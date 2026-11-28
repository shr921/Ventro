import React, { useState } from 'react';
import { supabase } from '../supabase';

export type AppUser = {
  id: string;
  email: string;
  displayName: string;
  phone?: string;
};

interface LoginModalProps {
  onClose: () => void;
  onAuthSuccess: (user: AppUser) => void;
}

type AuthTab = 'email' | 'phone';
type EmailMode = 'login' | 'signup';

const LoginModal: React.FC<LoginModalProps> = ({ onClose, onAuthSuccess }) => {
  const [tab, setTab] = useState<AuthTab>('email');
  const [emailMode, setEmailMode] = useState<EmailMode>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [loading, setLoading] = useState(false);

  const buildUser = async (): Promise<AppUser> => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw new Error(error?.message || 'User not found');

    const u = data.user;
    return {
      id: u.id,
      email: u.email ?? '',
      phone: u.phone ?? '',
      displayName:
        (u.user_metadata?.display_name as string) ||
        u.email ||
        u.phone ||
        'User',
    };
  };

  const handleEmailSubmit = async () => {
    try {
      setLoading(true);

      if (!email || !password) {
        alert('Please enter email and password.');
        return;
      }

      if (emailMode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: displayName || email.split('@')[0],
            },
          },
        });

        if (error) throw error;

        const user = await buildUser().catch(() => null);
        if (user) {
          onAuthSuccess(user);
          onClose();
        } else {
          alert('Account created. Please sign in.');
          setEmailMode('login');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        const user = await buildUser();
        onAuthSuccess(user);
        onClose();
      }
    } catch (e: any) {
      alert('Auth Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const sendOtp = async () => {
    try {
      setLoading(true);

      if (!phone) {
        alert('Enter phone in format +919876543210');
        return;
      }

      const { error } = await supabase.auth.signInWithOtp({ phone });
      if (error) throw error;

      setOtpSent(true);
      alert('OTP sent successfully.');
    } catch (e: any) {
      alert('OTP Send Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    try {
      setLoading(true);

      if (!phone || !otp) {
        alert('Enter phone and OTP.');
        return;
      }

      const { error } = await supabase.auth.verifyOtp({
        phone,
        token: otp,
        type: 'sms',
      });

      if (error) throw error;

      const user = await buildUser();
      onAuthSuccess(user);
      onClose();
    } catch (e: any) {
      alert('OTP Verify Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-xl p-6">
        <h2 className="text-xl font-bold text-slate-900">Sign In / Create Account</h2>
        <p className="text-sm text-slate-600 mt-1 mb-4">
          You can continue using <strong>Email + Password</strong> or <strong>Phone + SMS OTP</strong>.
        </p>

        <div className="flex gap-2 mb-4">
          <button
            onClick={() => {
              setTab('email');
              setOtpSent(false);
            }}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${
              tab === 'email' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Email
          </button>
          <button
            onClick={() => setTab('phone')}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${
              tab === 'phone' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Phone OTP
          </button>
        </div>

        {tab === 'email' && (
          <>
            <div className="text-xs text-slate-500 mb-2">
              Existing user? choose <strong>Sign In</strong> • New user? choose <strong>Create Account</strong>
            </div>

            <div className="flex gap-2 mb-3">
              <button
                onClick={() => setEmailMode('login')}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${
                  emailMode === 'login' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => setEmailMode('signup')}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${
                  emailMode === 'signup' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Create Account
              </button>
            </div>

            {emailMode === 'signup' && (
              <input
                className="w-full border rounded-lg px-3 py-2 mb-3"
                placeholder="Full name (optional)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            )}

            <input
              className="w-full border rounded-lg px-3 py-2 mb-3"
              placeholder="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <input
              className="w-full border rounded-lg px-3 py-2 mb-4"
              placeholder="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <button
              onClick={handleEmailSubmit}
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg font-semibold disabled:opacity-60"
            >
              {loading ? 'Please wait...' : emailMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </>
        )}

        {tab === 'phone' && (
          <>
            <div className="text-xs text-slate-500 mb-2">
              Use phone with country code. Example: <strong>+919876543210</strong>
            </div>

            <input
              className="w-full border rounded-lg px-3 py-2 mb-3"
              placeholder="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            {!otpSent ? (
              <button
                onClick={sendOtp}
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg font-semibold disabled:opacity-60"
              >
                {loading ? 'Sending OTP...' : 'Send OTP'}
              </button>
            ) : (
              <>
                <input
                  className="w-full border rounded-lg px-3 py-2 mb-3 mt-3"
                  placeholder="Enter OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
                <button
                  onClick={verifyOtp}
                  disabled={loading}
                  className="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg font-semibold disabled:opacity-60"
                >
                  {loading ? 'Verifying...' : 'Verify OTP'}
                </button>
              </>
            )}
          </>
        )}

        <div className="mt-4 text-right">
          <button onClick={onClose} className="text-slate-500 hover:text-slate-700 text-sm">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default LoginModal;