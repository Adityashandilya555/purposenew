import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Checkbox } from '../ui/checkbox';
import { Loader2, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

interface SignInProps {
    onToggleMode: () => void;
}

export default function SignIn({ onToggleMode }: SignInProps) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);

    const handleSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (error) throw error;

            // Check if email is verified
            if (data.user && !data.user.email_confirmed_at) {
                toast.warning('Please verify your email before signing in. Check your inbox for the verification link.');
                await supabase.auth.signOut();
                return;
            }

            toast.success('Successfully signed in!');
        } catch (error: any) {
            if (error.message?.includes('Email not confirmed')) {
                toast.error('Please verify your email before signing in. Check your inbox for the verification link.');
            } else {
                toast.error(error.message || 'Failed to sign in');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = async () => {
        if (!email) {
            toast.error('Please enter your email address first');
            return;
        }

        try {
            setLoading(true);
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: window.location.origin + '/reset-password',
            });

            if (error) throw error;
            toast.success('Password reset instructions sent to your email');
        } catch (error: any) {
            toast.error(error.message || 'Failed to send reset email');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="w-full max-w-md mx-auto p-8 bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl shadow-black/40">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-cyan-600 bg-clip-text text-transparent mb-2">
                    Welcome Back
                </h2>
                <p className="text-gray-400">Sign in to continue to your purpose</p>
            </div>

            <form onSubmit={handleSignIn} className="space-y-6">
                <div className="space-y-4">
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
                </div>

                <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                        <Checkbox
                            id="remember"
                            checked={rememberMe}
                            onCheckedChange={(checked: boolean) => setRememberMe(checked)}
                            className="border-gray-600 data-[state=checked]:bg-cyan-400 data-[state=checked]:border-cyan-400"
                        />
                        <label htmlFor="remember" className="text-gray-400 cursor-pointer select-none">
                            Remember me
                        </label>
                    </div>
                    <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-cyan-400 hover:text-cyan-300 transition-colors"
                    >
                        Forgot password?
                    </button>
                </div>

                <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-cyan-400 hover:bg-cyan-500 text-gray-900 font-semibold py-6 rounded-xl shadow-lg shadow-cyan-400/20 transition-all hover:shadow-cyan-400/40"
                >
                    {loading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                        'Sign In'
                    )}
                </Button>

                <div className="text-center text-sm text-gray-400">
                    Don't have an account?{' '}
                    <button
                        type="button"
                        onClick={onToggleMode}
                        className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors"
                    >
                        Sign Up
                    </button>
                </div>
            </form>
        </div>
    );
}
