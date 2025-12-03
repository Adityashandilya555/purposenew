import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Loader2, Mail, Lock, User, Eye, EyeOff, Check, X } from 'lucide-react';
import { toast } from 'sonner';

interface SignUpProps {
    onToggleMode: () => void;
}

export default function SignUp({ onToggleMode }: SignUpProps) {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const getPasswordStrength = (pass: string) => {
        let strength = 0;
        if (pass.length >= 8) strength++;
        if (/[A-Z]/.test(pass)) strength++;
        if (/[0-9]/.test(pass)) strength++;
        if (/[^A-Za-z0-9]/.test(pass)) strength++;
        return strength;
    };

    const strength = getPasswordStrength(password);

    const handleSignUp = async (e: React.FormEvent) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            toast.error('Passwords do not match');
            return;
        }

        if (strength < 3) {
            toast.error('Please choose a stronger password');
            return;
        }

        setLoading(true);

        try {
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    emailRedirectTo: `${window.location.origin}`,
                    data: {
                        full_name: fullName,
                        avatar_url: `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=22d3ee&color=0f172a`,
                    },
                },
            });

            if (error) throw error;

            // Check if email confirmation is required
            if (data.user && !data.user.email_confirmed_at) {
                toast.success('Account created! Please check your email to verify your account before signing in.');
                onToggleMode(); // Switch back to sign in
            } else {
                // Auto-confirm is enabled (no email verification required)
                toast.success('Account created successfully!');
            }
        } catch (error: any) {
            toast.error(error.message || 'Failed to create account');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="w-full max-w-md mx-auto p-8 bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl shadow-black/40">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-cyan-600 bg-clip-text text-transparent mb-2">
                    Create Account
                </h2>
                <p className="text-gray-400">Join the community and find your purpose</p>
            </div>

            <form onSubmit={handleSignUp} className="space-y-6">
                <div className="space-y-4">
                    <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <Input
                            type="text"
                            placeholder="Full Name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="pl-10 bg-black/20 border-white/10 text-gray-100 placeholder:text-gray-500 focus:border-cyan-400/50"
                            required
                        />
                    </div>

                    <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <Input
                            type="email"
                            placeholder="Email address"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="pl-10 bg-black/20 border-white/10 text-gray-100 placeholder:text-gray-500 focus:border-cyan-400/50"
                            required
                        />
                    </div>

                    <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <Input
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="pl-10 pr-10 bg-black/20 border-white/10 text-gray-100 placeholder:text-gray-500 focus:border-cyan-400/50"
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-cyan-400 transition-colors"
                        >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>

                    {/* Password Strength Indicator */}
                    {password && (
                        <div className="flex gap-1 h-1">
                            {[1, 2, 3, 4].map((i) => (
                                <div
                                    key={i}
                                    className={`flex-1 rounded-full transition-all duration-300 ${i <= strength
                                            ? strength < 2 ? 'bg-red-500' : strength < 3 ? 'bg-yellow-500' : 'bg-green-500'
                                            : 'bg-gray-700'
                                        }`}
                                />
                            ))}
                        </div>
                    )}

                    <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <Input
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Confirm Password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="pl-10 bg-black/20 border-white/10 text-gray-100 placeholder:text-gray-500 focus:border-cyan-400/50"
                            required
                        />
                    </div>
                </div>

                <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-cyan-400 hover:bg-cyan-500 text-gray-900 font-semibold py-6 rounded-xl shadow-lg shadow-cyan-400/20 transition-all hover:shadow-cyan-400/40"
                >
                    {loading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        'Create Account'
                    )}
                </Button>

                <div className="text-center text-sm text-gray-400">
                    Already have an account?{' '}
                    <button
                        type="button"
                        onClick={onToggleMode}
                        className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors"
                    >
                        Sign In
                    </button>
                </div>
            </form>
        </div>
    );
}
