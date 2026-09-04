import React, { useState, useEffect, useRef } from 'react';
import { EyeOff, Eye, X } from 'lucide-react';
import { Button } from './ui/Button';
import {
  initiateSignup,
  resendSignupOtp,
  verifySignupOtp,
  initiatePasswordReset,
  resendPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPassword,
} from '../lib/authApi';
import { useAuth } from '../context/AuthContext';
import { useScrollLock } from '../hooks/useScrollLock';

const RESEND_COOLDOWN_SECONDS = 30;

const emptySignupForm = {
  fullName: '',
  rollNo: '',
  collegeType: '', // 'iiit-una' or 'other'
  college: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

const emptyLoginForm = {
  email: '',
  password: '',
};

const emptyForgotForm = {
  email: '',
  password: '',
  confirmPassword: '',
};

export default function AuthModal({ isOpen, onClose, initialMode = 'signup' }) {
  const [mode, setMode] = useState(initialMode); // 'signup' | 'login' | 'forgot'
  // signup/login: 1 = form, 2 = OTP
  // forgot: 1 = email, 2 = OTP, 3 = new password
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [signupForm, setSignupForm] = useState(emptySignupForm);
  const [loginForm, setLoginForm] = useState(emptyLoginForm);
  const [forgotForm, setForgotForm] = useState(emptyForgotForm);
  const [otp, setOtp] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const { login } = useAuth();
  const cooldownIntervalRef = useRef(null);

  const startResendCooldown = () => {
    setResendCooldown(RESEND_COOLDOWN_SECONDS);

    if (cooldownIntervalRef.current) {
      clearInterval(cooldownIntervalRef.current);
    }

    cooldownIntervalRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(cooldownIntervalRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const resetAllState = () => {
    setStep(1);
    setMode(initialMode);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setSignupForm(emptySignupForm);
    setLoginForm(emptyLoginForm);
    setForgotForm(emptyForgotForm);
    setOtp('');
    setError('');
    setInfo('');
    setResendCooldown(0);

    if (cooldownIntervalRef.current) {
      clearInterval(cooldownIntervalRef.current);
    }
  };

  /* Prevent background scrolling while the modal is open.

     Uses the shared reference-counted lock rather than writing
     document.body.style.overflow directly. Three components need this, and when
     they each managed it alone the last cleanup to run won — which could leave
     the page frozen with nothing open. See useScrollLock for the detail. */
  useScrollLock(isOpen);

  // Handle Escape key to close modal
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      resetAllState();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialMode]);

  // Clean up the resend cooldown timer on unmount
  useEffect(() => {
    return () => {
      if (cooldownIntervalRef.current) {
        clearInterval(cooldownIntervalRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleSignupFieldChange = (e) => {
    const { name, value } = e.target;
    
    // When collegeType changes, update college accordingly
    if (name === 'collegeType') {
      if (value === 'iiit-una') {
        setSignupForm((prev) => ({ 
          ...prev, 
          collegeType: value,
          college: 'Indian Institute of Information Technology, Una'
        }));
      } else {
        setSignupForm((prev) => ({ 
          ...prev, 
          collegeType: value,
          college: ''
        }));
      }
    } else {
      setSignupForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleLoginFieldChange = (e) => {
    const { name, value } = e.target;
    setLoginForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (signupForm.password !== signupForm.confirmPassword) {
      setError('Password and confirm password do not match');
      return;
    }

    setIsSubmitting(true);

    try {
      await initiateSignup(signupForm);
      setStep(2);
      setInfo('OTP sent to your email.');
      startResendCooldown();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsSubmitting(true);

    try {
      await login(loginForm.email, loginForm.password);

      /* AuthModal is an overlay on top of the route where it was opened.
         Closing it is all a successful login needs: navigating to `/` here
         used to eject users from Events, Merch, Schedule, and any future
         page using this shared modal. Not navigating also preserves the
         current query string, hash, and scroll position automatically. */
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsSubmitting(true);

    try {
      await verifySignupOtp(signupForm.email, otp);
      setInfo('Account verified. You can now log in.');
      setMode('login');
      setStep(1);
      setLoginForm({ email: signupForm.email, password: '' });
      setSignupForm(emptySignupForm);
      setOtp('');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isSubmitting) return;

    setError('');
    setInfo('');
    setIsSubmitting(true);

    try {
      await resendSignupOtp(signupForm.email);
      setInfo('A new OTP has been sent to your email.');
      startResendCooldown();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  /* =========================================
     FORGOT PASSWORD
  ========================================= */

  const handleForgotFieldChange = (e) => {
    const { name, value } = e.target;
    setForgotForm((prev) => ({ ...prev, [name]: value }));
  };

  const openForgotPassword = () => {
    setMode('forgot');
    setStep(1);
    setOtp('');
    setError('');
    setInfo('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    // Carry over whatever they already typed on the login form.
    setForgotForm({ ...emptyForgotForm, email: loginForm.email });
  };

  const handleForgotInitiate = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsSubmitting(true);

    try {
      await initiatePasswordReset(forgotForm.email);
      setStep(2);
      setInfo('OTP sent to your email.');
      startResendCooldown();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsSubmitting(true);

    try {
      await verifyPasswordResetOtp(forgotForm.email, otp);
      setStep(3);
      setInfo('OTP verified. Choose a new password.');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotResendOtp = async () => {
    if (resendCooldown > 0 || isSubmitting) return;

    setError('');
    setInfo('');
    setIsSubmitting(true);

    try {
      await resendPasswordResetOtp(forgotForm.email);
      setInfo('A new OTP has been sent to your email.');
      startResendCooldown();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotReset = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (forgotForm.password !== forgotForm.confirmPassword) {
      setError('Password and confirm password do not match');
      return;
    }

    setIsSubmitting(true);

    try {
      // The OTP is sent again here on purpose: the backend
      // re-verifies it, so the reset cannot be completed by
      // knowing the email alone.
      await resetPassword({
        email: forgotForm.email,
        otp,
        password: forgotForm.password,
        confirmPassword: forgotForm.confirmPassword,
      });

      setMode('login');
      setStep(1);
      setLoginForm({ email: forgotForm.email, password: '' });
      setForgotForm(emptyForgotForm);
      setOtp('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setInfo('Password reset successful. You can now log in.');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackClick = () => {
    setError('');
    setInfo('');

    if (mode === 'forgot') {
      if (step === 3) {
        setStep(2);
        return;
      }

      if (step === 2) {
        setStep(1);
        setOtp('');
        return;
      }

      // From the email step, go back to the login form.
      setMode('login');
      setStep(1);
      setForgotForm(emptyForgotForm);
      return;
    }

    if (step === 2) {
      setStep(1);
      setOtp('');
    } else {
      onClose();
    }
  };

  const switchMode = () => {
    setMode(mode === 'signup' ? 'login' : 'signup');
    setStep(1);
    setError('');
    setInfo('');
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center px-4 auth-modal-overlay"
      data-auth-view={mode === 'signup' && step === 1 ? 'signup' : 'default'}
      onClick={onClose}
    >
      <div
        className={`relative w-full ${
          mode === 'signup' && step === 1 ? 'max-w-[650px]' : 'max-w-[420px]'
        } bg-[#1a0a10]/90 backdrop-blur-2xl border-[2px] border-white/80 rounded-[20px] py-8 md:py-10 shadow-[0_8px_32px_rgba(0,0,0,0.7)] transition-all duration-300 auth-modal-content`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex items-center justify-center w-8 h-8 bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 rounded-lg text-white/70 hover:text-white transition-all cursor-pointer z-50"
        >
          <X size={18} />
        </button>

        <div className="px-[20px]">
          <div className="relative flex items-center justify-center mb-6" style={{ marginTop: '20px' }}>
            <h2 id="auth-modal-title" className="text-white text-3xl md:text-4xl font-semibold tracking-wide font-sans m-0">
              {step === 2
                ? 'VERIFICATION'
                : mode === 'forgot'
                ? step === 3
                  ? 'NEW PASSWORD'
                  : 'RESET PASSWORD'
                : mode === 'signup'
                ? 'SIGN UP'
                : 'LOGIN'}
            </h2>
          </div>

          {(error || info) && (
            <p
              className={`text-center text-[13px] font-[600] px-[16px] mb-2 ${
                error ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {error || info}
            </p>
          )}

          {step === 1 && mode === 'signup' && (
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleSignupSubmit}>
              <div className="flex flex-col md:flex-row gap-5 md:gap-[24px]">
                <div className="flex flex-col gap-1.5 md:w-[348px] shrink-0">
                  <label htmlFor="signup-fullName" className="text-white/90 text-[15px] font-[650]">Full Name</label>
                  <input
                    id="signup-fullName"
                    type="text"
                    name="fullName"
                    value={signupForm.fullName}
                    onChange={handleSignupFieldChange}
                    placeholder="Neil Nitin Mukesh"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <label htmlFor="signup-rollNo" className="text-white/90 text-[15px] font-[650]">College Roll No.</label>
                  <input
                    id="signup-rollNo"
                    type="text"
                    name="rollNo"
                    value={signupForm.rollNo}
                    onChange={handleSignupFieldChange}
                    placeholder="214BTEC2026"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="signup-college" className="text-white/90 text-[15px] font-[650]">College Name</label>
                <select
                  id="signup-college"
                  name="collegeType"
                  value={signupForm.collegeType}
                  onChange={handleSignupFieldChange}
                  required
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors appearance-none cursor-pointer"
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='rgba(255,255,255,0.6)' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: 'right 12px center',
                    paddingRight: '36px'
                  }}
                >
                  <option value="" disabled>Select your college</option>
                  <option value="iiit-una">Indian Institute of Information Technology, Una</option>
                  <option value="other">Other</option>
                </select>
                
                {signupForm.collegeType === 'other' && (
                  <input
                    type="text"
                    name="college"
                    value={signupForm.college}
                    onChange={handleSignupFieldChange}
                    placeholder="Enter your college name"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors mt-2"
                  />
                )}
              </div>

              <div className="flex flex-col md:flex-row gap-5 md:gap-[24px]">
                <div className="flex flex-col gap-1.5 md:w-[348px] shrink-0">
                  <label htmlFor="signup-email" className="text-white/90 text-[15px] font-[650]">Email</label>
                  <input
                    id="signup-email"
                    type="email"
                    name="email"
                    value={signupForm.email}
                    onChange={handleSignupFieldChange}
                    placeholder="example@gmail.com"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <label htmlFor="signup-phone" className="text-white/90 text-[15px] font-[650]">Phone No.</label>
                  <input
                    id="signup-phone"
                    type="tel"
                    name="phone"
                    value={signupForm.phone}
                    onChange={handleSignupFieldChange}
                    placeholder="0000000000"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="signup-password" className="text-white/90 text-[15px] font-[650]">Password</label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={signupForm.password}
                    onChange={handleSignupFieldChange}
                    placeholder="***********"
                    required
                    minLength={8}
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors flex items-center justify-center"
                  >
                    {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="signup-confirmPassword" className="text-white/90 text-[15px] font-[650]">Confirm Password</label>
                <div className="relative">
                  <input
                    id="signup-confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    value={signupForm.confirmPassword}
                    onChange={handleSignupFieldChange}
                    placeholder="***********"
                    required
                    minLength={8}
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    aria-pressed={showConfirmPassword}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors flex items-center justify-center"
                  >
                    {showConfirmPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex justify-center mt-3">
                <Button
                  variant="register"
                  type="submit"
                  disabled={isSubmitting}
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  {isSubmitting ? 'PLEASE WAIT...' : 'SIGN UP'}
                </Button>
              </div>

              <p className="text-center text-white/90 text-[14px] mt-1 font-[650]">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={switchMode}
                  className="transition-colors ml-1 font-bold"
                  style={{ color: '#3b82f6' }}
                  onMouseEnter={(e) => e.target.style.color = '#60a5fa'}
                  onMouseLeave={(e) => e.target.style.color = '#3b82f6'}
                >
                  Login
                </button>
              </p>
            </form>
          )}

          {step === 1 && mode === 'login' && (
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleLoginSubmit}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-email" className="text-white/90 text-[15px] font-[650]">Email</label>
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  value={loginForm.email}
                  onChange={handleLoginFieldChange}
                  placeholder="example@gmail.com"
                  required
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[650] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-password" className="text-white/90 text-[15px] font-[650]">Password</label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={loginForm.password}
                    onChange={handleLoginFieldChange}
                    placeholder="***********"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[650] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors flex items-center justify-center"
                  >
                    {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
                <div className="flex justify-end mt-0.5">
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="text-white/80 hover:text-white text-[13px] font-[650] cursor-pointer transition-colors bg-transparent border-0 p-0"
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  disabled={isSubmitting}
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  {isSubmitting ? 'PLEASE WAIT...' : 'LOGIN'}
                </Button>
              </div>

              <p className="text-center text-white/90 text-[14px] mt-1 font-[650]">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={switchMode}
                  className="transition-colors ml-1 font-bold"
                  style={{ color: '#3b82f6' }}
                  onMouseEnter={(e) => e.target.style.color = '#60a5fa'}
                  onMouseLeave={(e) => e.target.style.color = '#3b82f6'}
                >
                  Sign Up
                </button>
              </p>
            </form>
          )}

          {step === 2 && mode !== 'forgot' && (
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleVerifyOtp}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="signup-otp" className="text-white/90 text-[15px] font-[650]">OTP</label>
                <input
                  id="signup-otp"
                  type="text"
                  maxLength="6"
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="0 0 0 0 0 0"
                  required
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[16px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors text-center tracking-[0.5em]"
                />
              </div>

              {/*
                We send from a Gmail address via Brevo, which fails
                DMARC alignment for gmail.com, so a fair number of
                these land in spam. Telling users up front is cheaper
                than losing them at the signup step.
              */}
              <p className="text-center text-white/60 text-[13px] leading-relaxed font-[500] m-0">
                Code sent to{' '}
                <span className="text-white/80 font-[650] break-all">
                  {signupForm.email}
                </span>
                .
                <br />
                Can&apos;t find it? Check your{' '}
                <span className="text-white/80 font-[650]">
                  spam
                </span>{' '}
                or{' '}
                <span className="text-white/80 font-[650]">
                  promotions
                </span>{' '}
                folder.
              </p>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  disabled={isSubmitting}
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  {isSubmitting ? 'PLEASE WAIT...' : 'VERIFY'}
                </Button>
              </div>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendCooldown > 0 || isSubmitting}
                className={`text-center text-white/70 text-[14px] mt-2 font-[650] tracking-wider transition-colors bg-transparent border-0 p-0 cursor-pointer ${
                  resendCooldown > 0 || isSubmitting
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:text-white'
                }`}
              >
                {resendCooldown > 0 ? `RESEND CODE (${resendCooldown}s)` : 'RESEND CODE'}
              </button>

              <button
                type="button"
                onClick={handleBackClick}
                className="text-center text-white/70 text-[14px] font-[650] tracking-wider hover:text-white transition-colors"
              >
                ← BACK
              </button>
            </form>
          )}

          {/* =========================================
              FORGOT PASSWORD - STEP 1: EMAIL
          ========================================= */}

          {mode === 'forgot' && step === 1 && (
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleForgotInitiate}>
              <p className="text-center text-white/60 text-[13px] leading-relaxed font-[500] m-0">
                Enter the email you signed up with and we&apos;ll send you a
                verification code.
              </p>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="forgot-email" className="text-white/90 text-[15px] font-[650]">Email</label>
                <input
                  id="forgot-email"
                  type="email"
                  name="email"
                  value={forgotForm.email}
                  onChange={handleForgotFieldChange}
                  placeholder="example@gmail.com"
                  required
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[650] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                />
              </div>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  disabled={isSubmitting}
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  {isSubmitting ? 'PLEASE WAIT...' : 'SEND OTP'}
                </Button>
              </div>

              <button
                type="button"
                onClick={handleBackClick}
                className="text-center text-white/70 text-[14px] font-[650] tracking-wider hover:text-white transition-colors"
              >
                ← BACK TO LOGIN
              </button>
            </form>
          )}

          {/* =========================================
              FORGOT PASSWORD - STEP 2: OTP
          ========================================= */}

          {mode === 'forgot' && step === 2 && (
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleForgotVerifyOtp}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="forgot-otp" className="text-white/90 text-[15px] font-[650]">OTP</label>
                <input
                  id="forgot-otp"
                  type="text"
                  maxLength="6"
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="0 0 0 0 0 0"
                  required
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[16px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors text-center tracking-[0.5em]"
                />
              </div>

              <p className="text-center text-white/60 text-[13px] leading-relaxed font-[500] m-0">
                Code sent to{' '}
                <span className="text-white/80 font-[650] break-all">
                  {forgotForm.email}
                </span>
                .
                <br />
                Can&apos;t find it? Check your{' '}
                <span className="text-white/80 font-[650]">
                  spam
                </span>{' '}
                or{' '}
                <span className="text-white/80 font-[650]">
                  promotions
                </span>{' '}
                folder.
              </p>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  disabled={isSubmitting}
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  {isSubmitting ? 'PLEASE WAIT...' : 'VERIFY'}
                </Button>
              </div>

              <button
                type="button"
                onClick={handleForgotResendOtp}
                disabled={resendCooldown > 0 || isSubmitting}
                className={`text-center text-white/70 text-[14px] mt-2 font-[650] tracking-wider transition-colors bg-transparent border-0 p-0 cursor-pointer ${
                  resendCooldown > 0 || isSubmitting
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:text-white'
                }`}
              >
                {resendCooldown > 0 ? `RESEND CODE (${resendCooldown}s)` : 'RESEND CODE'}
              </button>

              <button
                type="button"
                onClick={handleBackClick}
                className="text-center text-white/70 text-[14px] font-[650] tracking-wider hover:text-white transition-colors"
              >
                ← BACK
              </button>
            </form>
          )}

          {/* =========================================
              FORGOT PASSWORD - STEP 3: NEW PASSWORD
          ========================================= */}

          {mode === 'forgot' && step === 3 && (
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleForgotReset}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="forgot-newPassword" className="text-white/90 text-[15px] font-[650]">New Password</label>
                <div className="relative">
                  <input
                    id="forgot-newPassword"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={forgotForm.password}
                    onChange={handleForgotFieldChange}
                    placeholder="***********"
                    required
                    minLength={8}
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors flex items-center justify-center"
                  >
                    {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="forgot-confirmNewPassword" className="text-white/90 text-[15px] font-[650]">Confirm New Password</label>
                <div className="relative">
                  <input
                    id="forgot-confirmNewPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    value={forgotForm.confirmPassword}
                    onChange={handleForgotFieldChange}
                    placeholder="***********"
                    required
                    minLength={8}
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    aria-pressed={showConfirmPassword}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors flex items-center justify-center"
                  >
                    {showConfirmPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  disabled={isSubmitting}
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  {isSubmitting ? 'PLEASE WAIT...' : 'RESET PASSWORD'}
                </Button>
              </div>

              <button
                type="button"
                onClick={handleBackClick}
                className="text-center text-white/70 text-[14px] font-[650] tracking-wider hover:text-white transition-colors"
              >
                ← BACK
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
