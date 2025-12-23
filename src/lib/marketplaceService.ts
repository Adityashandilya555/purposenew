/**
 * Marketplace Service
 * 
 * Handles marketplace product queries and analytics.
 */

import { supabase } from './supabase';

export interface MarketplaceProduct {
    id: string;
    name: string;
    description: string;
    short_description?: string;
    category: string;
    tags: string[];
    pricing_type: 'free' | 'one_time' | 'subscription' | 'pay_per_use' | 'affiliate';
    price?: number;
    currency: string;
    thumbnail_url?: string;
    demo_url?: string;
    average_rating: number;
    review_count: number;
    featured: boolean;
}

/**
 * Get products matching given hashtags
 */
export async function getProductsByHashtags(
    hashtags: string[],
    limit: number = 5
): Promise<MarketplaceProduct[]> {
    try {
        if (!hashtags || hashtags.length === 0) {
            return [];
        }

        // Clean hashtags
        const cleanedTags = hashtags.map(t => t.toLowerCase().replace('#', ''));

        const { data, error } = await supabase
            .from('marketplace_products')
            .select('*')
            .eq('status', 'approved')
            .overlaps('tags', cleanedTags)
            .order('average_rating', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error fetching products by hashtags:', error);
            return [];
        }

        return data || [];
    } catch (error) {
        console.error('Error in getProductsByHashtags:', error);
        return [];
    }
}

/**
 * Format price for display
 */
export function formatPrice(product: MarketplaceProduct): string {
    if (product.pricing_type === 'free') {
        return 'Free';
    }

    if (!product.price) {
        return 'Contact for pricing';
    }

    const currency = product.currency || 'INR';
    const symbol = currency === 'INR' ? '₹' : '$';

    return `${symbol}${product.price.toLocaleString()}`;
}

/**
 * Track marketplace event
 */
export async function trackEvent(
    productId: string,
    eventType: 'impression' | 'click' | 'trial_started' | 'purchase',
    metadata?: {
        userId?: string;
        roomId?: string;
        source?: string;
        context?: string;
    }
): Promise<void> {
    try {
        await supabase.from('marketplace_events').insert({
            product_id: productId,
            user_id: metadata?.userId,
            room_id: metadata?.roomId,
            event_type: eventType,
            source: metadata?.source || 'direct',
            conversation_context: metadata?.context
        });
    } catch (error) {
        console.error('Error tracking marketplace event:', error);
    }
}

/**
 * Get featured products
 */
export async function getFeaturedProducts(limit: number = 10): Promise<MarketplaceProduct[]> {
    try {
        const { data, error } = await supabase
            .from('marketplace_products')
            .select('*')
            .eq('status', 'approved')
            .eq('featured', true)
            .order('average_rating', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('Error fetching featured products:', error);
            return [];
        }

        return data || [];
    } catch (error) {
        console.error('Error in getFeaturedProducts:', error);
        return [];
    }
}
