import { useState, useEffect, useRef } from 'react';
import { Bell, Check, X, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { getPendingRequests, acceptConnectionRequest, rejectConnectionRequest, ConnectedUser } from '../../lib/connectionService';

// Session storage key for tracking shown notifications
const SESSION_KEY_NOTIFICATION_SHOWN = 'purpose_connection_notification_shown';

interface NotificationsDropdownProps {
    onOpenConnectionDialog?: (tab: 'requests') => void;
}

export function NotificationsDropdown({ onOpenConnectionDialog }: NotificationsDropdownProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [pendingRequests, setPendingRequests] = useState<ConnectedUser[]>([]);
    const [loading, setLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState<Set<string>>(new Set());
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Track if we've shown the notification this session
    const hasShownRef = useRef(sessionStorage.getItem(SESSION_KEY_NOTIFICATION_SHOWN) === 'true');

    // Fetch pending requests
    const fetchRequests = async () => {
        setLoading(true);
        try {
            const requests = await getPendingRequests();
            setPendingRequests(requests);

            // Show login alert ONLY ONCE per session
            if (requests.length > 0 && !hasShownRef.current) {
                hasShownRef.current = true;
                sessionStorage.setItem(SESSION_KEY_NOTIFICATION_SHOWN, 'true');

                toast.info(
                    `You have ${requests.length} pending connection request${requests.length > 1 ? 's' : ''}!`,
                    {
                        duration: 5000,
                        action: {
                            label: 'View',
                            onClick: () => {
                                setIsOpen(true);
                            }
                        }
                    }
                );
            }
        } catch (error) {
            console.error('Error fetching requests:', error);
        } finally {
            setLoading(false);
        }
    };

    // Fetch on mount and periodically (but notification only shows once)
    useEffect(() => {
        fetchRequests();

        // Refresh every 30 seconds (updates badge count, but won't re-toast)
        const interval = setInterval(fetchRequests, 30000);
        return () => clearInterval(interval);
    }, []);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleAccept = async (connectionId: string, userId: string) => {
        setActionLoading(prev => new Set([...prev, userId]));
        try {
            const result = await acceptConnectionRequest(connectionId);
            if (result.success) {
                toast.success('Connection accepted!');
                setPendingRequests(prev => prev.filter(r => r.id !== userId));
            } else {
                toast.error(result.error || 'Failed to accept');
            }
        } catch (error) {
            toast.error('Something went wrong');
        } finally {
            setActionLoading(prev => {
                const next = new Set(prev);
                next.delete(userId);
                return next;
            });
        }
    };

    const handleReject = async (connectionId: string, userId: string) => {
        setActionLoading(prev => new Set([...prev, userId]));
        try {
            const result = await rejectConnectionRequest(connectionId);
            if (result.success) {
                toast.success('Request declined');
                setPendingRequests(prev => prev.filter(r => r.id !== userId));
            } else {
                toast.error(result.error || 'Failed to decline');
            }
        } catch (error) {
            toast.error('Something went wrong');
        } finally {
            setActionLoading(prev => {
                const next = new Set(prev);
                next.delete(userId);
                return next;
            });
        }
    };

    const getUserInitials = (name: string) => {
        return name
            ?.split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2) || 'U';
    };

    return (
        <div className="relative" ref={dropdownRef}>
            {/* Bell Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="relative p-2 rounded-lg hover:bg-white/5 transition-all"
            >
                <Bell className="w-5 h-5 text-gray-400" />
                {/* Notification Badge */}
                {pendingRequests.length > 0 && (
                    <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-cyan-400 rounded-full shadow-lg shadow-cyan-400/50 flex items-center justify-center text-[10px] font-bold text-black">
                        {pendingRequests.length > 9 ? '9+' : pendingRequests.length}
                    </span>
                )}
            </button>

            {/* Dropdown - appears below button, high z-index to overlay cover photo */}
            {isOpen && (
                <div className="absolute left-0 top-full mt-2 w-80 bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/50 rounded-2xl shadow-2xl shadow-black/50 overflow-hidden z-[9999]">
                    {/* Header */}
                    <div className="px-4 py-3 border-b border-zinc-800/50 flex items-center justify-between">
                        <h3 className="font-semibold text-white">Connection Requests</h3>
                        {pendingRequests.length > 0 && (
                            <span className="text-xs bg-cyan-400/20 text-cyan-400 px-2 py-0.5 rounded-full">
                                {pendingRequests.length} pending
                            </span>
                        )}
                    </div>

                    {/* Content */}
                    <div className="max-h-80 overflow-y-auto">
                        {loading && pendingRequests.length === 0 ? (
                            <div className="flex items-center justify-center py-8">
                                <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                        ) : pendingRequests.length === 0 ? (
                            <div className="py-8 text-center">
                                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-zinc-800/50 flex items-center justify-center">
                                    <UserPlus className="w-6 h-6 text-gray-500" />
                                </div>
                                <p className="text-gray-400 text-sm">No pending requests</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-zinc-800/50">
                                {pendingRequests.map(request => (
                                    <div key={request.id} className="p-3 hover:bg-zinc-800/30 transition-colors">
                                        <div className="flex items-center gap-3">
                                            {/* Avatar */}
                                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                                {request.avatar_url ? (
                                                    <img src={request.avatar_url} alt={request.full_name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-white text-sm font-bold">
                                                        {getUserInitials(request.full_name)}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Info */}
                                            <div className="flex-1 min-w-0">
                                                <p className="text-white font-medium text-sm truncate">{request.full_name}</p>
                                                <p className="text-gray-500 text-xs truncate">{request.title || 'Wants to connect'}</p>
                                            </div>

                                            {/* Actions */}
                                            <div className="flex gap-1.5">
                                                <button
                                                    onClick={() => handleAccept(request.connection_id!, request.id)}
                                                    disabled={actionLoading.has(request.id)}
                                                    className="p-1.5 rounded-lg bg-cyan-400 text-black hover:bg-cyan-300 transition-all disabled:opacity-50"
                                                    title="Accept"
                                                >
                                                    <Check className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleReject(request.connection_id!, request.id)}
                                                    disabled={actionLoading.has(request.id)}
                                                    className="p-1.5 rounded-lg bg-zinc-700 text-gray-300 hover:bg-red-500/20 hover:text-red-400 transition-all disabled:opacity-50"
                                                    title="Decline"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Footer - View All */}
                    {pendingRequests.length > 0 && onOpenConnectionDialog && (
                        <div className="px-4 py-3 border-t border-zinc-800/50">
                            <button
                                onClick={() => {
                                    setIsOpen(false);
                                    onOpenConnectionDialog('requests');
                                }}
                                className="w-full text-center text-sm text-cyan-400 hover:text-cyan-300 transition-colors font-medium"
                            >
                                View all requests
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
