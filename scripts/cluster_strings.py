#!/usr/bin/env python3
"""
Cluster Strings Script

This script clusters unclustered strings into thread rooms using:
1. Hashtag-based grouping (primary clustering)
2. HDBSCAN on embeddings (advanced clustering)

Environment Variables:
- SUPABASE_URL: Supabase project URL
- SUPABASE_KEY: Supabase service role key (for bypassing RLS)
- GEMINI_API_KEY: Google Gemini API key

Usage:
    python scripts/cluster_strings.py [--room-id UUID] [--min-cluster-size N]

Requirements:
    pip install supabase google-generativeai numpy hdbscan
"""

import os
import sys
import argparse
import numpy as np
from typing import Optional

try:
    from supabase import create_client
    import google.generativeai as genai
except ImportError as e:
    print(f"Missing dependency: {e}")
    print("Install with: pip install supabase google-generativeai numpy hdbscan")
    sys.exit(1)

# Try to import HDBSCAN for advanced clustering
try:
    from hdbscan import HDBSCAN
    HDBSCAN_AVAILABLE = True
except ImportError:
    HDBSCAN_AVAILABLE = False
    print("Warning: hdbscan not installed. Using hashtag-only clustering.")


def get_env_var(name: str) -> str:
    """Get environment variable or raise error."""
    value = os.environ.get(name)
    if not value:
        raise ValueError(f"Environment variable {name} is required")
    return value


def generate_thread_title(sample_contents: list[str], model) -> str:
    """Generate a thread title using Gemini."""
    try:
        samples = "\n\n".join([c[:200] for c in sample_contents[:3]])
        prompt = f"""These posts share a common theme:

{samples}

Generate a 5-8 word thread title. Return ONLY the title."""
        
        response = model.generate_content(prompt)
        title = response.text.strip().strip('"\'')
        return title if title else "Community Discussion"
    except Exception as e:
        print(f"Error generating title: {e}")
        return "Community Discussion"


def cluster_by_hashtags(strings: list[dict], supabase, model, min_size: int = 5) -> list[dict]:
    """Cluster strings by their primary hashtag."""
    # Group by primary hashtag
    hashtag_groups: dict[str, list[dict]] = {}
    
    for s in strings:
        hashtags = s.get('hashtags', [])
        if hashtags and len(hashtags) > 0:
            primary_tag = hashtags[0]
            if primary_tag not in hashtag_groups:
                hashtag_groups[primary_tag] = []
            hashtag_groups[primary_tag].append(s)
    
    print(f"Found {len(hashtag_groups)} hashtag groups")
    
    created_threads = []
    
    for hashtag, group_strings in hashtag_groups.items():
        if len(group_strings) >= min_size:
            print(f"  Creating thread for #{hashtag} ({len(group_strings)} strings)")
            
            # Generate title
            sample_contents = [s['content'] for s in group_strings[:3]]
            title = generate_thread_title(sample_contents, model)
            
            # Collect all hashtags and their counts
            hashtag_counts = {}
            for s in group_strings:
                for tag in s.get('hashtags', []):
                    hashtag_counts[tag] = hashtag_counts.get(tag, 0) + 1
            
            primary_hashtags = sorted(
                hashtag_counts.keys(),
                key=lambda x: hashtag_counts[x],
                reverse=True
            )[:5]
            
            # Create thread room (string_count is updated by trigger when strings are assigned)
            parent_room_id = group_strings[0].get('room_id')
            result = supabase.table('thread_rooms').insert({
                'parent_room_id': parent_room_id,
                'title': title,
                'primary_hashtags': primary_hashtags
            }).execute()
            
            thread_id = result.data[0]['id']
            
            # Assign strings to thread
            string_ids = [s['id'] for s in group_strings]
            supabase.table('strings') \
                .update({'thread_room_id': thread_id}) \
                .in_('id', string_ids) \
                .execute()
            
            created_threads.append({
                'id': thread_id,
                'title': title,
                'string_count': len(group_strings),
                'hashtags': primary_hashtags
            })
            
            print(f"    Created: {title}")
    
    return created_threads


def cluster_by_embeddings(strings: list[dict], supabase, model, min_size: int = 5) -> list[dict]:
    """Advanced clustering using HDBSCAN on embeddings."""
    if not HDBSCAN_AVAILABLE:
        print("HDBSCAN not available, skipping embedding-based clustering")
        return []
    
    # Filter strings with embeddings
    strings_with_embeddings = [s for s in strings if s.get('embedding')]
    
    if len(strings_with_embeddings) < min_size:
        print(f"Not enough strings with embeddings: {len(strings_with_embeddings)}")
        return []
    
    print(f"Clustering {len(strings_with_embeddings)} strings by embedding...")
    
    # Extract embeddings as numpy array
    embeddings = np.array([s['embedding'] for s in strings_with_embeddings])
    
    # Run HDBSCAN
    clusterer = HDBSCAN(
        min_cluster_size=min_size,
        min_samples=3,
        metric='cosine',
        cluster_selection_epsilon=0.3
    )
    labels = clusterer.fit_predict(embeddings)
    
    unique_labels = set(labels)
    unique_labels.discard(-1)  # Remove noise label
    
    print(f"Found {len(unique_labels)} clusters")
    
    created_threads = []
    
    for cluster_id in unique_labels:
        cluster_indices = np.where(labels == cluster_id)[0]
        cluster_strings = [strings_with_embeddings[i] for i in cluster_indices]
        
        if len(cluster_strings) < min_size:
            continue
        
        print(f"  Processing cluster {cluster_id} ({len(cluster_strings)} strings)")
        
        # Get common hashtags
        hashtag_counts = {}
        for s in cluster_strings:
            for tag in s.get('hashtags', []):
                hashtag_counts[tag] = hashtag_counts.get(tag, 0) + 1
        
        primary_hashtags = sorted(
            hashtag_counts.keys(),
            key=lambda x: hashtag_counts[x],
            reverse=True
        )[:5]
        
        # Generate title
        sample_contents = [s['content'] for s in cluster_strings[:3]]
        title = generate_thread_title(sample_contents, model)
        
        # Create thread room (string_count is updated by trigger when strings are assigned)
        parent_room_id = cluster_strings[0].get('room_id')
        result = supabase.table('thread_rooms').insert({
            'parent_room_id': parent_room_id,
            'title': title,
            'primary_hashtags': primary_hashtags,
            'cluster_id': int(cluster_id)
        }).execute()
        
        thread_id = result.data[0]['id']
        
        # Assign strings to thread
        string_ids = [s['id'] for s in cluster_strings]
        supabase.table('strings') \
            .update({'thread_room_id': thread_id}) \
            .in_('id', string_ids) \
            .execute()
        
        created_threads.append({
            'id': thread_id,
            'title': title,
            'string_count': len(cluster_strings),
            'cluster_id': int(cluster_id)
        })
        
        print(f"    Created: {title}")
    
    return created_threads


def run_clustering(room_id: Optional[str] = None, min_cluster_size: int = 5, use_hdbscan: bool = False):
    """Main clustering function."""
    # Initialize clients
    supabase_url = get_env_var('SUPABASE_URL')
    supabase_key = get_env_var('SUPABASE_KEY')
    gemini_key = get_env_var('GEMINI_API_KEY')
    
    supabase = create_client(supabase_url, supabase_key)
    genai.configure(api_key=gemini_key)
    model = genai.GenerativeModel('gemini-2.0-flash-exp')
    
    print("Fetching unclustered strings...")
    
    # Build query - for hashtag clustering, we don't require embeddings
    query = supabase.table('strings') \
        .select('id, content, hashtags, embedding, room_id') \
        .is_('thread_room_id', 'null')
    
    if room_id:
        query = query.eq('room_id', room_id)
    
    response = query.execute()
    strings = response.data
    
    print(f"Found {len(strings)} unclustered strings")
    
    if len(strings) < min_cluster_size:
        print(f"Not enough strings to cluster (minimum: {min_cluster_size})")
        return
    
    # Run hashtag-based clustering first
    print("\n--- Hashtag-based Clustering ---")
    hashtag_threads = cluster_by_hashtags(strings, supabase, model, min_cluster_size)
    
    # Optionally run embedding-based clustering on remaining strings
    if use_hdbscan:
        print("\n--- Embedding-based Clustering ---")
        # Re-fetch unclustered strings
        response = supabase.table('strings') \
            .select('id, content, hashtags, embedding, room_id') \
            .is_('thread_room_id', 'null') \
            .not_.is_('embedding', 'null') \
            .execute()
        
        remaining_strings = response.data
        embedding_threads = cluster_by_embeddings(remaining_strings, supabase, model, min_cluster_size)
    else:
        embedding_threads = []
    
    # Summary
    total_threads = len(hashtag_threads) + len(embedding_threads)
    print(f"\n=== Clustering Complete ===")
    print(f"Threads created from hashtags: {len(hashtag_threads)}")
    print(f"Threads created from embeddings: {len(embedding_threads)}")
    print(f"Total threads created: {total_threads}")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Cluster strings into thread rooms')
    parser.add_argument('--room-id', type=str, help='Filter to specific room ID')
    parser.add_argument('--min-cluster-size', type=int, default=5, help='Minimum strings per cluster')
    parser.add_argument('--use-hdbscan', action='store_true', help='Use HDBSCAN for embedding clustering')
    
    args = parser.parse_args()
    
    run_clustering(
        room_id=args.room_id,
        min_cluster_size=args.min_cluster_size,
        use_hdbscan=args.use_hdbscan
    )
