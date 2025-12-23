import { useState, useEffect } from 'react';
import { X, MapPin, GraduationCap, Briefcase, Filter, UserPlus, Check, UserMinus, Clock, Users, Search } from 'lucide-react';
import { toast } from 'sonner';
import {
    sendConnectionRequest,
    removeConnection,
    acceptConnectionRequest,
    getMyConnections,
    getPendingRequests,
    getSuggestions,
    getAllUsersWithDegree,
    ConnectedUser
} from '../../lib/connectionService';
import { useDebounce } from '../../hooks/useDebounce';

interface ConnectionSearchDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    searchQuery: string;
}

type TabType = 'all' | 'suggestions' | 'connections' | 'requests';

// Filter options
const LOCATION_FILTERS = ['All Locations', 'San Francisco', 'New York', 'London', 'Remote', 'India'];
const COLLEGE_FILTERS = ['All Colleges', 'Stanford', 'MIT', 'Harvard', 'IIT', 'Other'];

export function ConnectionSearchDialog({ open, onOpenChange, searchQuery: initialSearchQuery }: ConnectionSearchDialogProps) {
    const [activeTab, setActiveTab] = useState<TabType>('suggestions');
    const [users, setUsers] = useState<ConnectedUser[]>([]);
    const [filteredUsers, setFilteredUsers] = useState<ConnectedUser[]>([]);
    const [loading, setLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState<Set<string>>(new Set());
    const [locationFilter, setLocationFilter] = useState('All Locations');
    const [collegeFilter, setCollegeFilter] = useState('All Colleges');
    const [showFilters, setShowFilters] = useState(false);
    // Internal search state - manages its own search independently
    const [searchQuery, setSearchQuery] = useState(initialSearchQuery || '');
    // Debounce search query to prevent excessive filtering
    const debouncedSearchQuery = useDebounce(searchQuery, 300);

    // Fetch users based on active tab
    useEffect(() => {
        const fetchUsers = async () => {
            if (!open) return;

            setLoading(true);
            try {
                let data: ConnectedUser[] = [];

                switch (activeTab) {
                    case 'all':
                        data = await getAllUsersWithDegree();
                        break;
                    case 'suggestions':
                        data = await getSuggestions();
                        break;
                    case 'connections':
                        data = await getMyConnections();
                        break;
                    case 'requests':
                        data = await getPendingRequests();
                        break;
                }

                setUsers(data);
            } catch (error) {
                console.error('Error fetching users:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchUsers();
    }, [open, activeTab]);

    // Filter users based on search query and filters
    useEffect(() => {
        let filtered = users;

        // Search by name or title/work (using debounced value)
        if (debouncedSearchQuery.trim()) {
            const query = debouncedSearchQuery.toLowerCase();
            filtered = filtered.filter(user =>
                user.full_name?.toLowerCase().includes(query) ||
                user.title?.toLowerCase().includes(query)
            );
        }

        // Filter by location
        if (locationFilter !== 'All Locations') {
            filtered = filtered.filter(user =>
                user.location?.toLowerCase().includes(locationFilter.toLowerCase())
            );
        }

        // Filter by college
        if (collegeFilter !== 'All Colleges') {
            filtered = filtered.filter(user =>
                user.education?.toLowerCase().includes(collegeFilter.toLowerCase())
            );
        }

        setFilteredUsers(filtered);
    }, [debouncedSearchQuery, locationFilter, collegeFilter, users]);

    const handleConnect = async (userId: string) => {
        setActionLoading(prev => new Set([...prev, userId]));
        try {
            const result = await sendConnectionRequest(userId);
            if (result.success) {
                toast.success('Connection request sent!');
                // Update local state
                setUsers(prev => prev.map(u =>
                    u.id === userId ? { ...u, connection_status: 'pending', is_requester: true } : u
                ));
            } else {
                toast.error(result.error || 'Failed to send request');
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

    const handleAccept = async (connectionId: string, userId: string) => {
        setActionLoading(prev => new Set([...prev, userId]));
        try {
            const result = await acceptConnectionRequest(connectionId);
            if (result.success) {
                toast.success('Connection accepted!');
                // Remove from requests list if on requests tab
                if (activeTab === 'requests') {
                    setUsers(prev => prev.filter(u => u.id !== userId));
                } else {
                    setUsers(prev => prev.map(u =>
                        u.id === userId ? { ...u, connection_status: 'accepted', network_degree: 1 } : u
                    ));
                }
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

    const handleRemove = async (userId: string) => {
        setActionLoading(prev => new Set([...prev, userId]));
        try {
            const result = await removeConnection(userId);
            if (result.success) {
                toast.success('Connection removed');
                // Remove from connections list if on connections tab
                if (activeTab === 'connections') {
                    setUsers(prev => prev.filter(u => u.id !== userId));
                } else {
                    setUsers(prev => prev.map(u =>
                        u.id === userId ? { ...u, connection_status: null, network_degree: null } : u
                    ));
                }
            } else {
                toast.error(result.error || 'Failed to remove');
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

    const getDegreeBadge = (degree: 1 | 2 | 3 | null | undefined) => {
        if (!degree) return null;

        const colors = {
            1: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
            2: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
            3: 'bg-purple-500/20 text-purple-400 border-purple-500/30'
        };

        return (
            <span className={`text-xs px-2 py-0.5 rounded-full border ${colors[degree]}`}>
                {degree === 1 ? '1st' : degree === 2 ? '2nd' : '3rd'}
            </span>
        );
    };

    const renderActionButton = (user: ConnectedUser) => {
        const isLoading = actionLoading.has(user.id);

        // Pending request from this user - show Accept/Decline
        if (user.connection_status === 'pending' && !user.is_requester) {
            return (
                <div className="flex gap-2">
                    <button
                        onClick={() => handleAccept(user.connection_id!, user.id)}
                        disabled={isLoading}
                        className="px-4 py-2 rounded-full font-medium text-sm bg-cyan-400 text-black hover:bg-cyan-300 transition-all flex items-center gap-1"
                    >
                        <Check className="w-4 h-4" />
                        Accept
                    </button>
                </div>
            );
        }

        // Already connected - show Connected with remove option
        if (user.connection_status === 'accepted') {
            return (
                <button
                    onClick={() => handleRemove(user.id)}
                    disabled={isLoading}
                    className="px-4 py-2 rounded-full font-medium text-sm bg-zinc-700 text-gray-300 hover:bg-red-500/20 hover:text-red-400 transition-all flex items-center gap-2 group"
                >
                    <Check className="w-4 h-4 group-hover:hidden" />
                    <UserMinus className="w-4 h-4 hidden group-hover:block" />
                    <span className="group-hover:hidden">Connected</span>
                    <span className="hidden group-hover:block">Remove</span>
                </button>
            );
        }

        // Pending request sent by current user
        if (user.connection_status === 'pending' && user.is_requester) {
            return (
                <button
                    disabled
                    className="px-4 py-2 rounded-full font-medium text-sm bg-zinc-700/50 text-gray-400 flex items-center gap-2"
                >
                    <Clock className="w-4 h-4" />
                    Pending
                </button>
            );
        }

        // Not connected - show Connect button
        return (
            <button
                onClick={() => handleConnect(user.id)}
                disabled={isLoading}
                className="px-4 py-2 rounded-full font-medium text-sm bg-cyan-400 text-black hover:bg-cyan-300 hover:shadow-cyan-400/30 transition-all shadow-lg flex items-center gap-2"
            >
                {isLoading ? (
                    'Sending...'
                ) : (
                    <>
                        <UserPlus className="w-4 h-4" />
                        Connect
                    </>
                )}
            </button>
        );
    };

    if (!open) return null;

    return (
        <>
            {/* Glassmorphism overlay - covers everything except top and bottom nav */}
            <div
                className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xl"
                style={{ top: '72px', bottom: '80px' }}
                onClick={() => onOpenChange(false)}
            />

            {/* Modal container */}
            <div
                className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl max-h-[75vh] overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="bg-gradient-to-br from-zinc-900 via-zinc-900/95 to-zinc-800/90 backdrop-blur-2xl rounded-3xl border border-zinc-700/50 shadow-2xl shadow-black/50 overflow-hidden flex flex-col max-h-[75vh]">
                    {/* Header */}
                    <div className="flex items-center justify-between p-6 border-b border-zinc-800/50">
                        <div>
                            <h2 className="text-2xl font-bold text-white">Find Connections</h2>
                            <p className="text-gray-400 text-sm mt-1">
                                Discover and connect with people
                            </p>
                        </div>
                        <button
                            onClick={() => onOpenChange(false)}
                            className="p-2 rounded-full bg-zinc-800/80 hover:bg-zinc-700 transition-all text-gray-400 hover:text-white"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Search Input */}
                    <div className="px-6 py-4 border-b border-zinc-800/30">
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search people, topics, threads..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-zinc-800/60 border border-zinc-700/50 rounded-xl text-white placeholder:text-gray-500 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/30 transition-all"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Tabs */}
                    <div className="px-6 py-3 border-b border-zinc-800/30">
                        <div className="flex gap-2 bg-zinc-800/50 rounded-full p-1">
                            {[
                                { id: 'suggestions', label: 'Suggestions', icon: Users },
                                { id: 'all', label: 'All Users', icon: Users },
                                { id: 'connections', label: 'My Network', icon: Check },
                                { id: 'requests', label: 'Requests', icon: Clock },
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id as TabType)}
                                    className={`flex-1 px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center justify-center gap-2 ${activeTab === tab.id
                                        ? 'bg-cyan-400 text-black'
                                        : 'text-gray-400 hover:text-white'
                                        }`}
                                >
                                    <tab.icon className="w-4 h-4" />
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Filters */}
                    <div className="px-6 py-3 border-b border-zinc-800/30">
                        <button
                            onClick={() => setShowFilters(!showFilters)}
                            className="flex items-center gap-2 text-cyan-400 hover:text-cyan-300 transition-colors"
                        >
                            <Filter className="w-4 h-4" />
                            <span className="text-sm font-medium">Filters</span>
                        </button>

                        {showFilters && (
                            <div className="flex flex-wrap gap-3 mt-3">
                                {/* Location Filter */}
                                <div className="flex items-center gap-2">
                                    <MapPin className="w-4 h-4 text-gray-400" />
                                    <select
                                        value={locationFilter}
                                        onChange={(e) => setLocationFilter(e.target.value)}
                                        className="bg-zinc-800/80 border border-zinc-700/50 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-cyan-400/50"
                                    >
                                        {LOCATION_FILTERS.map(loc => (
                                            <option key={loc} value={loc}>{loc}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* College Filter */}
                                <div className="flex items-center gap-2">
                                    <GraduationCap className="w-4 h-4 text-gray-400" />
                                    <select
                                        value={collegeFilter}
                                        onChange={(e) => setCollegeFilter(e.target.value)}
                                        className="bg-zinc-800/80 border border-zinc-700/50 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-cyan-400/50"
                                    >
                                        {COLLEGE_FILTERS.map(col => (
                                            <option key={col} value={col}>{col}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Reset Filters */}
                                {(locationFilter !== 'All Locations' || collegeFilter !== 'All Colleges') && (
                                    <button
                                        onClick={() => {
                                            setLocationFilter('All Locations');
                                            setCollegeFilter('All Colleges');
                                        }}
                                        className="text-sm text-gray-400 hover:text-white transition-colors px-3 py-1.5"
                                    >
                                        Reset
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Results */}
                    <div className="flex-1 overflow-y-auto p-6">
                        {loading ? (
                            <div className="flex items-center justify-center py-12">
                                <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                        ) : filteredUsers.length === 0 ? (
                            <div className="text-center py-12">
                                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-zinc-800/50 flex items-center justify-center">
                                    <UserPlus className="w-8 h-8 text-gray-500" />
                                </div>
                                <p className="text-gray-400">
                                    {activeTab === 'connections' ? 'No connections yet' :
                                        activeTab === 'requests' ? 'No pending requests' :
                                            'No users found'}
                                </p>
                                <p className="text-gray-500 text-sm mt-1">
                                    {activeTab === 'suggestions' ? 'Connect with people to see suggestions' :
                                        'Try adjusting your search or filters'}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {filteredUsers.map(user => (
                                    <div
                                        key={user.id}
                                        className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-800/40 hover:bg-zinc-800/60 border border-zinc-700/30 hover:border-zinc-600/50 transition-all group"
                                    >
                                        {/* Avatar */}
                                        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg flex-shrink-0 overflow-hidden">
                                            {user.avatar_url ? (
                                                <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-white text-lg font-bold">
                                                    {getUserInitials(user.full_name)}
                                                </span>
                                            )}
                                        </div>

                                        {/* User Info */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-white font-semibold truncate">{user.full_name}</h3>
                                                {getDegreeBadge(user.network_degree)}
                                            </div>
                                            {user.title && (
                                                <div className="flex items-center gap-1.5 text-gray-400 text-sm mt-0.5">
                                                    <Briefcase className="w-3.5 h-3.5" />
                                                    <span className="truncate">{user.title}</span>
                                                </div>
                                            )}
                                            <div className="flex items-center gap-4 mt-1">
                                                {user.location && (
                                                    <div className="flex items-center gap-1 text-gray-500 text-xs">
                                                        <MapPin className="w-3 h-3" />
                                                        <span>{user.location}</span>
                                                    </div>
                                                )}
                                                {user.mutual_count && user.mutual_count > 0 && (
                                                    <div className="flex items-center gap-1 text-cyan-400 text-xs">
                                                        <Users className="w-3 h-3" />
                                                        <span>{user.mutual_count} mutual</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Action Button */}
                                        {renderActionButton(user)}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="px-6 py-4 border-t border-zinc-800/50 bg-zinc-900/50">
                        <p className="text-gray-500 text-sm text-center">
                            {activeTab === 'connections'
                                ? `${filteredUsers.length} connection${filteredUsers.length !== 1 ? 's' : ''}`
                                : `Showing ${filteredUsers.length} user${filteredUsers.length !== 1 ? 's' : ''}`
                            }
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
