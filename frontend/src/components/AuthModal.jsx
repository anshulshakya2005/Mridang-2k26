import React, { useState, useEffect } from 'react';
import { EyeOff, Eye, X } from 'lucide-react';
import { Button } from './ui/Button';

export default function AuthModal({ isOpen, onClose, initialMode = 'signup' }) {
  const [mode, setMode] = useState(initialMode); // 'signup' or 'login'
  const [step, setStep] = useState(1); // 1 for form, 2 for OTP
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [isOpen]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setMode(initialMode);
      setShowPassword(false);
      setShowConfirmPassword(false);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setStep(2); // Move to OTP verification
  };

  const handleBackClick = () => {
    if (step === 2) {
      setStep(1);
    } else {
      onClose();
    }
  };

  const switchMode = () => {
    setMode(mode === 'signup' ? 'login' : 'signup');
    setStep(1);
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center px-4 auth-modal-overlay"
      onClick={onClose}
    >
      <div
        className={`relative w-full ${
          mode === 'signup' && step === 1 ? 'max-w-[650px]' : 'max-w-[420px]'
        } bg-[#1a0a10]/90 backdrop-blur-2xl border-[2px] border-white/80 rounded-[20px] py-8 md:py-10 shadow-[0_8px_32px_rgba(0,0,0,0.7)] transition-all duration-300 auth-modal-content`}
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
            <h2 className="text-white text-3xl md:text-4xl font-semibold tracking-wide font-sans m-0">
              {step === 2 ? 'VERIFICATION' : mode === 'signup' ? 'SIGN UP' : 'LOGIN'}
            </h2>
          </div>

          {step === 1 && mode === 'signup' && (
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleSubmit}>
              <div className="flex flex-col md:flex-row gap-5 md:gap-[24px]">
                <div className="flex flex-col gap-1.5 md:w-[348px] shrink-0">
                  <label className="text-white/90 text-[15px] font-[650]">Full Name</label>
                  <input
                    type="text"
                    placeholder="Neil Nitin Mukesh"
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <label className="text-white/90 text-[15px] font-[650]">College Roll No.</label>
                  <input
                    type="text"
                    placeholder="214BTEC2026"
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">College Name</label>
                <input
                  type="text"
                  placeholder="Indian Institute of Information Technology, Una"
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                />
              </div>

              <div className="flex flex-col md:flex-row gap-5 md:gap-[24px]">
                <div className="flex flex-col gap-1.5 md:w-[348px] shrink-0">
                  <label className="text-white/90 text-[15px] font-[650]">Email</label>
                  <input
                    type="email"
                    placeholder="example@gmail.com"
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <label className="text-white/90 text-[15px] font-[650]">Phone No.</label>
                  <input
                    type="tel"
                    placeholder="0000000000"
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="***********"
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors flex items-center justify-center"
                  >
                    {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">Confirm Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="***********"
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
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
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  SIGN UP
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
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleSubmit}>
              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">Email</label>
                <input
                  type="email"
                  placeholder="example@gmail.com"
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[650] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="***********"
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[650] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors flex items-center justify-center"
                  >
                    {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
                <div className="flex justify-end mt-0.5">
                  <span className="text-white/80 hover:text-white text-[13px] font-[650] cursor-pointer transition-colors">
                    Forgot Password?
                  </span>
                </div>
              </div>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  LOGIN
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

          {step === 2 && (
            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={(e) => e.preventDefault()}>
              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">OTP</label>
                <input
                  type="text"
                  maxLength="4"
                  placeholder="0 0 0 0"
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[16px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors text-center tracking-[0.5em]"
                />
              </div>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  VERIFY
                </Button>
              </div>

              <p className="text-center text-white/70 text-[14px] mt-2 font-[650] tracking-wider cursor-pointer hover:text-white transition-colors">
                RESEND CODE
              </p>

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
