import { useState, useCallback } from 'react';
import { logger } from '../lib/logger';
import { supabase } from '../lib/supabase';
import { compressImage, uploadMultipleImages, deleteImage } from '../lib/imageUtils';
import { toast } from 'sonner';

export interface WallPost {
    id: string;
    user_id: string;
    content: string;
    images: string[];
    created_at: string;
    // Poll data
    poll_question?: string;
    poll_options?: Array<{ id: string; text: string }>;
    // Joined profile data
    profiles?: {
        id: string;
        full_name: string;
        avatar_url: string;
        username: string;
    } | null;
    // Aggregated counts
    likes_count: number;
    comments_count: number;
    user_has_liked: boolean;
    // Poll votes
    votes?: Array<{ option_id: string }>;
    user_vote?: string; // option_id the user voted for
}

export interface WallComment {
    id: string;
    post_id: string;
    user_id: string;
    content: string;
    created_at: string;
    profiles?: {
        id: string;
        full_name: string;
        avatar_url: string;
    } | null;
}

export function useWallPosts() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    /**
     * Creates a new wall post
     */
    const createPost = useCallback(async (
        content: string,
        userId: string,
        images?: File[],
        pollQuestion?: string,
        pollOptions?: Array<{ id: string; text: string }>
    ): Promise<WallPost | null> => {
        try {
            setLoading(true);
            setError(null);

            // Upload images if provided
            let imageUrls: string[] = [];
            if (images && images.length > 0) {
                const compressedImages = await Promise.all(
                    images.map(img => compressImage(img, 1200, 1200, 0.85))
                );
                imageUrls = await uploadMultipleImages(compressedImages, 'post-images', userId);
            }

            // Insert post
            const { data, error: insertError } = await supabase
                .from('wall_posts')
                .insert({
                    user_id: userId,
                    content: content.trim(),
                    images: imageUrls,
                    poll_question: pollQuestion,
                    poll_options: pollOptions,
                })
                .select('*')
                .single();

            if (insertError) {
                console.error('Insert error:', insertError);
                throw insertError;
            }

            toast.success('Post created!');
            return data as WallPost;
        } catch (err) {
            const error = err as Error;
            setError(error);
            toast.error('Failed to create post: ' + error.message);
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    /**
     * Deletes a wall post (RLS ensures only owner can delete)
     */
    const deletePost = useCallback(async (postId: string): Promise<boolean> => {
        try {
            setLoading(true);
            logger.debug('🗑️ Deleting post:', postId);

            // Get post images for cleanup
            const { data: post, error: fetchError } = await supabase
                .from('wall_posts')
                .select('images')
                .eq('id', postId)
                .single();

            if (fetchError) {
                console.error('Error fetching post:', fetchError);
                throw fetchError;
            }

            // Delete images from storage
            if (post?.images && Array.isArray(post.images) && post.images.length > 0) {
                for (const imageUrl of post.images) {
                    try {
                        const path = imageUrl.split('/post-images/')[1];
                        if (path) {
                            await deleteImage('post-images', path);
                        }
                    } catch (imgError) {
                        console.warn('Failed to delete image:', imgError);
                    }
                }
            }

            // Delete post - RLS will verify ownership
            const { error: deleteError } = await supabase
                .from('wall_posts')
                .delete()
                .eq('id', postId);

            if (deleteError) {
                console.error('Delete error:', deleteError);
                throw deleteError;
            }

            logger.debug('✅ Post deleted successfully');
            toast.success('Post deleted!');
            return true;
        } catch (err) {
            const error = err as Error;
            setError(error);
            toast.error('Failed to delete post: ' + error.message);
            return false;
        } finally {
            setLoading(false);
        }
    }, []);

    /**
     * Fetches wall posts with profile and engagement data
     */
    const fetchPosts = useCallback(async (
        currentUserId?: string,
        limit: number = 50,
        filterByUserId?: string
    ): Promise<WallPost[]> => {
        try {
            setLoading(true);

            // Build query
            let query = supabase
                .from('wall_posts')
                .select(`
          *,
          likes:wall_likes(count),
          comments:wall_comments(count),
          votes:wall_poll_votes(option_id, user_id)
        `)
                .order('created_at', { ascending: false })
                .limit(limit);

            // Filter by specific user if provided (for profile wall)
            if (filterByUserId) {
                query = query.eq('user_id', filterByUserId);
            }

            const { data: postsData, error: postsError } = await query;

            if (postsError) {
                console.error('Fetch posts error:', postsError);
                throw postsError;
            }

            if (!postsData || postsData.length === 0) {
                return [];
            }

            // Get unique user IDs to fetch profiles
            const userIds = [...new Set(postsData.map(p => p.user_id))];

            // Fetch profiles
            const { data: profilesData } = await supabase
                .from('profiles')
                .select('id, full_name, avatar_url, username')
                .in('id', userIds);

            const profilesMap = new Map(
                (profilesData || []).map(p => [p.id, p])
            );

            // Check which posts current user has liked
            let likedPostIds = new Set<string>();
            if (currentUserId) {
                const postIds = postsData.map(p => p.id);
                const { data: userLikes } = await supabase
                    .from('wall_likes')
                    .select('post_id')
                    .eq('user_id', currentUserId)
                    .in('post_id', postIds);

                likedPostIds = new Set(userLikes?.map(l => l.post_id) || []);
            }

            // Merge data
            return postsData.map(post => {
                const userVote = currentUserId
                    ? post.votes?.find((v: any) => v.user_id === currentUserId)?.option_id
                    : undefined;

                return {
                    ...post,
                    profiles: profilesMap.get(post.user_id) || null,
                    likes_count: post.likes?.[0]?.count || 0,
                    comments_count: post.comments?.[0]?.count || 0,
                    user_has_liked: likedPostIds.has(post.id),
                    user_vote: userVote,
                };
            }) as WallPost[];
        } catch (err) {
            const error = err as Error;
            setError(error);
            toast.error('Failed to load posts');
            return [];
        } finally {
            setLoading(false);
        }
    }, []);

    /**
     * Likes a post
     */
    const likePost = useCallback(async (postId: string, userId: string): Promise<boolean> => {
        try {
            const { error } = await supabase
                .from('wall_likes')
                .insert({ post_id: postId, user_id: userId });

            if (error) throw error;
            return true;
        } catch (err) {
            console.error('Like error:', err);
            return false;
        }
    }, []);

    /**
     * Unlikes a post
     */
    const unlikePost = useCallback(async (postId: string, userId: string): Promise<boolean> => {
        try {
            const { error } = await supabase
                .from('wall_likes')
                .delete()
                .eq('post_id', postId)
                .eq('user_id', userId);

            if (error) throw error;
            return true;
        } catch (err) {
            console.error('Unlike error:', err);
            return false;
        }
    }, []);

    /**
     * Casts a vote on a poll
     */
    const votePoll = useCallback(async (postId: string, userId: string, optionId: string): Promise<boolean> => {
        try {
            const { error } = await supabase
                .from('wall_poll_votes')
                .insert({
                    post_id: postId,
                    user_id: userId,
                    option_id: optionId
                });

            if (error) {
                if (error.code === '23505') { // Unique constraint violation
                    toast.error('You have already voted on this poll');
                } else {
                    throw error;
                }
                return false;
            }
            return true;
        } catch (err) {
            console.error('Vote error:', err);
            toast.error('Failed to register vote');
            return false;
        }
    }, []);

    /**
     * Fetches comments for a post
     */
    const fetchComments = useCallback(async (postId: string): Promise<WallComment[]> => {
        try {
            const { data: commentsData, error } = await supabase
                .from('wall_comments')
                .select('*')
                .eq('post_id', postId)
                .order('created_at', { ascending: true });

            if (error) throw error;
            if (!commentsData || commentsData.length === 0) return [];

            // Fetch profiles for commenters
            const userIds = [...new Set(commentsData.map(c => c.user_id))];
            const { data: profilesData } = await supabase
                .from('profiles')
                .select('id, full_name, avatar_url')
                .in('id', userIds);

            const profilesMap = new Map(
                (profilesData || []).map(p => [p.id, p])
            );

            return commentsData.map(comment => ({
                ...comment,
                profiles: profilesMap.get(comment.user_id) || null,
            })) as WallComment[];
        } catch (err) {
            console.error('Fetch comments error:', err);
            return [];
        }
    }, []);

    /**
     * Creates a comment on a post
     */
    const createComment = useCallback(async (
        postId: string,
        userId: string,
        content: string
    ): Promise<WallComment | null> => {
        try {
            const { data, error } = await supabase
                .from('wall_comments')
                .insert({
                    post_id: postId,
                    user_id: userId,
                    content: content.trim(),
                })
                .select('*')
                .single();

            if (error) throw error;

            // Fetch profile
            const { data: profile } = await supabase
                .from('profiles')
                .select('id, full_name, avatar_url')
                .eq('id', userId)
                .single();

            return {
                ...data,
                profiles: profile || null,
            } as WallComment;
        } catch (err) {
            console.error('Create comment error:', err);
            toast.error('Failed to add comment');
            return null;
        }
    }, []);

    /**
     * Deletes a comment (RLS ensures only owner can delete)
     */
    const deleteComment = useCallback(async (commentId: string): Promise<boolean> => {
        try {
            const { error } = await supabase
                .from('wall_comments')
                .delete()
                .eq('id', commentId);

            if (error) throw error;
            return true;
        } catch (err) {
            console.error('Delete comment error:', err);
            return false;
        }
    }, []);

    /**
     * Fetches wall posts from all 1st-degree connections
     * Returns a chronological feed of posts from connected users
     */
    const fetchConnectionsFeed = useCallback(async (
        currentUserId: string,
        limit: number = 50
    ): Promise<WallPost[]> => {
        try {
            setLoading(true);

            // Step 1: Get all accepted connections for current user
            const { data: connections, error: connError } = await supabase
                .from('connections')
                .select('requester_id, addressee_id')
                .eq('status', 'accepted')
                .or(`requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`);

            if (connError) {
                console.error('Error fetching connections:', connError);
                throw connError;
            }

            if (!connections || connections.length === 0) {
                return []; // No connections, no feed
            }

            // Extract the IDs of connected users (the other party in each connection)
            const connectedUserIds = connections.map(c =>
                c.requester_id === currentUserId ? c.addressee_id : c.requester_id
            );

            if (connectedUserIds.length === 0) {
                return [];
            }

            // Step 2: Fetch posts from connected users
            const { data: postsData, error: postsError } = await supabase
                .from('wall_posts')
                .select(`
                    *,
                    likes:wall_likes(count),
                    comments:wall_comments(count),
                    votes:wall_poll_votes(option_id, user_id)
                `)
                .in('user_id', connectedUserIds)
                .order('created_at', { ascending: false })
                .limit(limit);

            if (postsError) {
                console.error('Fetch connections feed error:', postsError);
                throw postsError;
            }

            if (!postsData || postsData.length === 0) {
                return [];
            }

            // Step 3: Get unique user IDs to fetch profiles
            const userIds = [...new Set(postsData.map(p => p.user_id))];

            // Fetch profiles for post authors
            const { data: profilesData } = await supabase
                .from('profiles')
                .select('id, full_name, avatar_url, username')
                .in('id', userIds);

            const profilesMap = new Map(
                (profilesData || []).map(p => [p.id, p])
            );

            // Step 4: Check which posts current user has liked
            const postIds = postsData.map(p => p.id);
            const { data: userLikes } = await supabase
                .from('wall_likes')
                .select('post_id')
                .eq('user_id', currentUserId)
                .in('post_id', postIds);

            const likedPostIds = new Set(userLikes?.map(l => l.post_id) || []);

            // Step 5: Merge data and return
            return postsData.map(post => {
                const userVote = post.votes?.find((v: any) => v.user_id === currentUserId)?.option_id;

                return {
                    ...post,
                    profiles: profilesMap.get(post.user_id) || null,
                    likes_count: post.likes?.[0]?.count || 0,
                    comments_count: post.comments?.[0]?.count || 0,
                    user_has_liked: likedPostIds.has(post.id),
                    user_vote: userVote,
                };
            }) as WallPost[];
        } catch (err) {
            const error = err as Error;
            setError(error);
            toast.error('Failed to load connections feed');
            return [];
        } finally {
            setLoading(false);
        }
    }, []);

    return {
        loading,
        error,
        createPost,
        deletePost,
        fetchPosts,
        fetchConnectionsFeed,
        likePost,
        unlikePost,
        votePoll,
        fetchComments,
        createComment,
        deleteComment,
    };
}
