/**
 * MarketplacePage Component
 * 
 * Displays the marketplace for AI agents and automation tools.
 */

import { useState, useEffect } from 'react';
import { X, Loader2, ShoppingBag, Star, ExternalLink } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface MarketplacePageProps {
    onClose: () => void;
}

interface Product {
    id: string;
    name: string;
    description: string;
    short_description?: string;
    category: string;
    pricing_type: string;
    price?: number;
    thumbnail_url?: string;
    demo_url?: string;
    average_rating: number;
    review_count: number;
    featured: boolean;
}

export function MarketplacePage({ onClose }: MarketplacePageProps) {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const { data, error } = await supabase
                    .from('marketplace_products')
                    .select('*')
                    .eq('status', 'approved')
                    .order('featured', { ascending: false })
                    .order('created_at', { ascending: false })
                    .limit(20);

                if (error) throw error;
                setProducts(data || []);
            } catch (error) {
                console.error('Error fetching products:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, []);

    return (
        <div className="max-w-6xl mx-auto p-4 md:p-8">
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
                        <ShoppingBag className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-white">Marketplace</h1>
                        <p className="text-gray-400 text-sm">AI Agents & Automation Tools</p>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="p-2 rounded-lg hover:bg-white/5 transition-colors"
                >
                    <X className="w-5 h-5 text-gray-400" />
                </button>
            </div>

            {loading ? (
                <div className="flex items-center justify-center h-64">
                    <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
                </div>
            ) : products.length === 0 ? (
                <div className="text-center py-16">
                    <ShoppingBag className="w-16 h-16 mx-auto mb-4 text-gray-600" />
                    <h3 className="text-xl font-semibold text-gray-400 mb-2">No products yet</h3>
                    <p className="text-gray-500">Check back soon for AI agents and tools!</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {products.map((product) => (
                        <div
                            key={product.id}
                            className="bg-zinc-900/50 rounded-xl border border-zinc-800 overflow-hidden hover:border-orange-500/30 transition-colors"
                        >
                            <div className="h-40 bg-gradient-to-br from-orange-500/20 to-purple-500/20 flex items-center justify-center">
                                {product.thumbnail_url ? (
                                    <img src={product.thumbnail_url} alt={product.name} className="w-full h-full object-cover" />
                                ) : (
                                    <ShoppingBag className="w-12 h-12 text-orange-400/50" />
                                )}
                            </div>
                            <div className="p-4">
                                <div className="flex items-start justify-between mb-2">
                                    <h3 className="font-semibold text-white">{product.name}</h3>
                                    {product.featured && (
                                        <span className="px-2 py-0.5 bg-orange-500/20 text-orange-400 text-xs rounded-full">Featured</span>
                                    )}
                                </div>
                                <p className="text-gray-400 text-sm mb-3 line-clamp-2">
                                    {product.short_description || product.description}
                                </p>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1">
                                        <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                                        <span className="text-sm text-gray-300">{product.average_rating.toFixed(1)}</span>
                                        <span className="text-xs text-gray-500">({product.review_count})</span>
                                    </div>
                                    <span className="text-sm font-medium text-orange-400">
                                        {product.pricing_type === 'free' ? 'Free' : `₹${product.price}`}
                                    </span>
                                </div>
                                {product.demo_url && (
                                    <a
                                        href={product.demo_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-3 flex items-center justify-center gap-2 w-full py-2 bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 rounded-lg text-sm transition-colors"
                                    >
                                        <ExternalLink className="w-4 h-4" />
                                        Try Demo
                                    </a>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
