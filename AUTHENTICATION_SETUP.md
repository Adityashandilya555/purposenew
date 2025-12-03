# Authentication Setup Guide

This guide explains how the Supabase authentication is configured in this application and how to properly set it up.

## Overview

The application uses Supabase for authentication with the following features:
- Email/Password authentication
- Email verification
- Password reset
- Session persistence
- Logout confirmation
- Profile management

## Authentication Flow

### 1. Sign Up Flow
1. User visits app and sees Sign In page
2. User clicks "Sign Up" to toggle to Sign Up form
3. User enters full name, email, and password
4. User submits the form
5. System creates account in Supabase
6. **Email verification email is sent**
7. User sees success message to check email
8. Form switches back to Sign In mode

### 2. Email Verification Flow
1. User receives verification email from Supabase
2. User clicks verification link in email
3. Email is confirmed in Supabase
4. User is redirected back to the application
5. User can now sign in

### 3. Sign In Flow
1. User enters email and password
2. User submits the form
3. System checks if email is verified
4. If not verified: User sees warning and is signed out
5. If verified: User is signed in and redirected to profile view
6. Session is persisted in local storage

### 4. Session Persistence
- Sessions are automatically persisted by Supabase in local storage
- When user refreshes the page, session is restored
- Auth state is synchronized across all tabs
- Session remains active until explicit logout

### 5. Logout Flow
1. User clicks logout button in header
2. Confirmation dialog appears
3. User confirms logout
4. Session is cleared from local storage
5. User is redirected to Sign In page

## Supabase Configuration

### Required Configuration in Supabase Dashboard

#### 1. Email Settings
Navigate to **Authentication > Email Templates** in your Supabase dashboard:

**Confirm Signup Template:**
- Make sure email confirmation is enabled
- Configure the email template as needed
- The redirect URL is automatically set to your app origin

**Email Verification:**
- Go to **Authentication > Settings**
- Make sure "Enable email confirmations" is **ENABLED**
- This ensures users must verify their email before signing in

#### 2. URL Configuration
Navigate to **Authentication > URL Configuration**:

**Site URL:**
- Set to your production URL (e.g., `https://yourdomain.com`)
- For development, use `http://localhost:5173` or your dev server URL

**Redirect URLs:**
- Add your production URL
- Add your development URL
- These URLs must match the `emailRedirectTo` in the SignUp component

#### 3. Database Setup

Run the SQL in `supabase_schema.sql` to create:
- `profiles` table
- Row Level Security policies
- Trigger to auto-create profile on user signup

```sql
-- This is already in supabase_schema.sql
-- Just run it in your Supabase SQL editor
```

### Environment Variables

Make sure your `.env.local` file contains:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Code Structure

### Key Files

1. **`src/lib/supabase.ts`**
   - Supabase client initialization
   - Used throughout the app for auth operations

2. **`src/contexts/AuthContext.tsx`**
   - Auth context provider
   - Manages session state
   - Handles auth state changes
   - Provides `signOut` function

3. **`src/components/auth/SignIn.tsx`**
   - Sign in form
   - Email verification check
   - Forgot password functionality

4. **`src/components/auth/SignUp.tsx`**
   - Sign up form
   - Password strength indicator
   - Email redirect configuration

5. **`src/App.tsx`**
   - Main app component
   - Auth routing logic
   - Logout confirmation dialog

6. **`src/main.tsx`**
   - App entry point
   - Toaster component for notifications

## Testing the Authentication

### Test Sign Up
1. Start the development server: `npm run dev`
2. Click "Sign Up"
3. Enter a valid email and strong password
4. Check your email for verification link
5. Click the verification link
6. You should be redirected back to the app

### Test Sign In (Before Verification)
1. Try to sign in with unverified email
2. You should see a warning message
3. You should remain on the sign in page

### Test Sign In (After Verification)
1. Sign in with verified email and password
2. You should be redirected to the profile view
3. You should see your profile information

### Test Session Persistence
1. Sign in successfully
2. Refresh the page
3. You should remain signed in
4. Open another tab with the same URL
5. You should be signed in there too

### Test Logout
1. While signed in, click the logout button (top right)
2. Confirmation dialog should appear
3. Click "Sign Out"
4. You should be redirected to Sign In page
5. Refresh the page
6. You should still be on Sign In page (session cleared)

## Troubleshooting

### Issue: Email verification emails not sending
**Solution:**
- Check your Supabase email settings
- Make sure SMTP is configured properly
- Check spam folder

### Issue: Users can sign in without email verification
**Solution:**
- Go to Supabase Dashboard > Authentication > Settings
- Enable "Email confirmations"
- Users created before this setting will need to verify

### Issue: Redirect after verification goes to wrong URL
**Solution:**
- Update the `emailRedirectTo` in `SignUp.tsx`
- Make sure the URL is in your Supabase allowed redirect URLs
- Check that the Site URL is correctly configured

### Issue: Session not persisting
**Solution:**
- Check browser local storage
- Make sure cookies are enabled
- Check for any console errors
- Verify Supabase client is initialized correctly

### Issue: "Invalid API key" error
**Solution:**
- Check your `.env.local` file
- Make sure variable names are correct (must start with `VITE_`)
- Restart your development server after changing env variables

## Security Notes

1. **Never commit `.env.local` to git** - It contains sensitive keys
2. **Use Row Level Security** - The schema includes RLS policies
3. **Email verification is required** - Don't disable this in production
4. **ANON key is public** - It's safe to expose in client-side code
5. **Service role key should NEVER be in client code** - Only use anon key

## Additional Features to Consider

- Social authentication (Google, GitHub, etc.)
- Two-factor authentication
- Password complexity requirements
- Rate limiting for auth attempts
- Account deletion
- Email change with verification
- Profile picture upload

## Support

If you encounter issues:
1. Check the browser console for errors
2. Check the Supabase logs in the dashboard
3. Verify all configuration steps above
4. Check Supabase documentation: https://supabase.com/docs/guides/auth
