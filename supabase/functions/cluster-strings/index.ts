/**
 * Cluster Strings Edge Function
 * 
 * Supabase Edge Function that clusters unclustered strings
 * into thread rooms based on hashtags and semantic similarity.
 * 
 * Deploy: supabase functions deploy cluster-strings
 * Invoke: POST /functions/v1/cluster-strings with { room_id?: string }
 */

// @ts-ignore - Deno module
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
// @ts-ignore - Deno module
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// @ts-ignore - Deno global
declare const Deno: { env: { get: (key: string) => string | undefined } };

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const supabase = createClient(
            Deno.env.get("SUPABASE_URL")!,
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );

        const body = await req.json().catch(() => ({}));
        const { room_id } = body;

        console.log("Starting clustering job", { room_id });

        // Step 1: Get unclustered strings with embeddings and hashtags
        let query = supabase
            .from("strings")
            .select("id, content, hashtags, embedding, room_id")
            .is("thread_room_id", null)
            .not("embedding", "is", null);

        if (room_id) {
            query = query.eq("room_id", room_id);
        }

        const { data: strings, error: fetchError } = await query;
        if (fetchError) throw fetchError;

        console.log(`Found ${strings?.length || 0} unclustered strings`);

        if (!strings || strings.length < 5) {
            return new Response(
                JSON.stringify({
                    message: "Not enough strings to cluster",
                    count: strings?.length || 0
                }),
                { headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        // Step 2: Group by primary hashtag first (cheap clustering)
        const hashtagGroups: Record<string, typeof strings> = {};

        for (const str of strings) {
            if (str.hashtags && str.hashtags.length > 0) {
                // Use primary hashtag as group key
                const primaryTag = str.hashtags[0];
                if (!hashtagGroups[primaryTag]) {
                    hashtagGroups[primaryTag] = [];
                }
                hashtagGroups[primaryTag].push(str);
            }
        }

        console.log(`Grouped into ${Object.keys(hashtagGroups).length} hashtag groups`);

        // Step 3: Create threads for groups with 5+ strings
        const createdThreads = [];

        for (const [hashtag, groupStrings] of Object.entries(hashtagGroups)) {
            if (groupStrings.length >= 5) {
                console.log(`Processing hashtag group: ${hashtag} (${groupStrings.length} strings)`);

                // Generate thread title using Gemini
                const sampleContent = groupStrings
                    .slice(0, 3)
                    .map((s: { content: string }) => s.content.slice(0, 200))
                    .join("\n\n");

                let title = `${hashtag.charAt(0).toUpperCase() + hashtag.slice(1)} Discussion`;

                try {
                    const geminiResponse = await fetch(
                        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${Deno.env.get("GEMINI_API_KEY")}`,
                        {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                contents: [{
                                    parts: [{
                                        text: `These posts share a common theme:\n\n${sampleContent}\n\nGenerate a 5-8 word thread title. Return ONLY the title.`
                                    }]
                                }]
                            })
                        }
                    );

                    const geminiData = await geminiResponse.json();
                    const generatedTitle = geminiData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                    if (generatedTitle) {
                        title = generatedTitle.replace(/^["']|["']$/g, '');
                    }
                } catch (geminiError) {
                    console.warn("Failed to generate title with Gemini:", geminiError);
                    // Continue with default title
                }

                // Get all unique hashtags from the group
                const groupHashtags: Record<string, number> = {};
                for (const str of groupStrings) {
                    for (const tag of str.hashtags || []) {
                        groupHashtags[tag] = (groupHashtags[tag] || 0) + 1;
                    }
                }
                const primaryHashtags = Object.entries(groupHashtags)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5)
                    .map(([tag]) => tag);

                // Create thread room (string_count is updated by trigger when strings are assigned)
                const parentRoomId = groupStrings[0].room_id;
                const { data: thread, error: threadError } = await supabase
                    .from("thread_rooms")
                    .insert({
                        parent_room_id: parentRoomId,
                        title,
                        primary_hashtags: primaryHashtags,
                    })
                    .select()
                    .single();

                if (threadError) {
                    console.error("Error creating thread:", threadError);
                    continue;
                }

                console.log(`Created thread: ${title}`);

                // Assign strings to thread
                const stringIds = groupStrings.map((s: { id: string }) => s.id);
                const { error: updateError } = await supabase
                    .from("strings")
                    .update({ thread_room_id: thread.id })
                    .in("id", stringIds);

                if (updateError) {
                    console.error("Error assigning strings to thread:", updateError);
                }

                createdThreads.push({
                    id: thread.id,
                    title,
                    stringCount: groupStrings.length,
                    hashtags: primaryHashtags
                });
            }
        }

        console.log(`Clustering complete. Created ${createdThreads.length} threads.`);

        return new Response(
            JSON.stringify({
                message: "Clustering complete",
                threadsCreated: createdThreads.length,
                threads: createdThreads
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );

    } catch (error: any) {
        console.error("Clustering error:", error);
        return new Response(
            JSON.stringify({ error: error.message }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }
});
