import React, { useState, useEffect, useRef } from 'react';
import { EyeOff, Eye, ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Button } from '../components/ui/Button';
import { initiateSignup, resendSignupOtp, verifySignupOtp } from '../lib/authApi';

const RESEND_COOLDOWN_SECONDS = 30;

const emptyForm = {
  fullName: '',
  rollNo: '',
  collegeType: '', // 'iiit-una' or 'other'
  college: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

export default function Signup() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [step, setStep] = useState(1);

  const [form, setForm] = useState(emptyForm);
  const [otp, setOtp] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const navigate = useNavigate();
  const cooldownIntervalRef = useRef(null);
  /* The post-verification redirect timer. Held in a ref so it can be cancelled on
     unmount - see the cleanup effect below. */
  const redirectTimeoutRef = useRef(null);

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

  useEffect(() => {
    return () => {
      if (cooldownIntervalRef.current) {
        clearInterval(cooldownIntervalRef.current);
      }

      /* The redirect timer is cleared too. It was previously fire-and-forget, so
         navigating away during the 1.2s "Redirecting to login..." window left it
         pending and it then called navigate() after this component had unmounted -
         yanking the user to /login from wherever they had gone. */
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, []);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    
    // When collegeType changes, update college accordingly
    if (name === 'collegeType') {
      if (value === 'iiit-una') {
        setForm((prev) => ({ 
          ...prev, 
          collegeType: value,
          college: 'Indian Institute of Information Technology, Una'
        }));
      } else {
        setForm((prev) => ({ 
          ...prev, 
          collegeType: value,
          college: ''
        }));
      }
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (form.password !== form.confirmPassword) {
      setError('Password and confirm password do not match');
      return;
    }

    setIsSubmitting(true);

    try {
      await initiateSignup(form);
      setStep(2);
      setInfo('OTP sent to your email.');
      startResendCooldown();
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
      await verifySignupOtp(form.email, otp);
      setInfo('Account verified! Redirecting to login...');
      redirectTimeoutRef.current = setTimeout(
        () => navigate('/login'),
        1200
      );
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
      await resendSignupOtp(form.email);
      setInfo('A new OTP has been sent to your email.');
      startResendCooldown();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col pt-48 pb-12 font-sans">
      <Navbar />

      {/* Container for the form */}
      <div className="flex-1 flex items-center justify-center px-4 w-full h-full relative z-10 mt-16 lg:mt-24 animate-page-in">

        {/* Glassmorphism Card */}
        <div className={`w-full ${step === 1 ? 'max-w-[650px]' : 'max-w-[420px]'} bg-[#1a0a10]/80 backdrop-blur-2xl border-[2px] border-white/80 rounded-[20px] py-8 md:py-10 shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all duration-300`}>
          {step === 1 ? (
          <div className="px-[20px]">
            <div className="relative flex items-center justify-center mb-6" style={{ marginTop: '20px' }}>
              <Link 
                to="/"
                className="absolute left-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-10 h-10 bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 rounded-xl text-white/70 hover:text-white transition-all shadow-[0_4px_12px_rgba(0,0,0,0.1)]"
              >
                <ArrowLeft size={20} strokeWidth={2.5} />
              </Link>
              <h2 className="text-white text-3xl md:text-4xl font-semibold tracking-wide font-sans m-0">
                SIGN UP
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

            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleSignupSubmit}>
              {/* Row 1: Full Name & Roll No */}
              <div className="flex flex-col md:flex-row gap-5 md:gap-[24px]">
                <div className="flex flex-col gap-1.5 md:w-[348px] shrink-0">
                  <label className="text-white/90 text-[15px] font-[650]">Full Name</label>
                  <input
                    type="text"
                    name="fullName"
                    value={form.fullName}
                    onChange={handleFieldChange}
                    placeholder="Neil Nitin Mukesh"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <label className="text-white/90 text-[15px] font-[650]">College Roll No.</label>
                  <input
                    type="text"
                    name="rollNo"
                    value={form.rollNo}
                    onChange={handleFieldChange}
                    placeholder="214BTEC2026"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
              </div>

              {/* Row 2: College Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">College Name</label>
                <select
                  name="collegeType"
                  value={form.collegeType}
                  onChange={handleFieldChange}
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
                
                {form.collegeType === 'other' && (
                  <input
                    type="text"
                    name="college"
                    value={form.college}
                    onChange={handleFieldChange}
                    placeholder="Enter your college name"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors mt-2"
                  />
                )}
              </div>

              {/* Row 3: Email & Phone No */}
              <div className="flex flex-col md:flex-row gap-5 md:gap-[24px]">
                <div className="flex flex-col gap-1.5 md:w-[348px] shrink-0">
                  <label className="text-white/90 text-[15px] font-[650]">Email</label>
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleFieldChange}
                    placeholder="example@gmail.com"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <label className="text-white/90 text-[15px] font-[650]">Phone No.</label>
                  <input
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleFieldChange}
                    placeholder="0000000000"
                    required
                    className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[500] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                  />
                </div>
              </div>

              {/* Row 4: Password */}
              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={form.password}
                    onChange={handleFieldChange}
                    placeholder="***********"
                    required
                    minLength={8}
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

              {/* Row 5: Confirm Password */}
              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">Confirm Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    value={form.confirmPassword}
                    onChange={handleFieldChange}
                    placeholder="***********"
                    required
                    minLength={8}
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

              {/* Submit Button */}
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

              {/* Login Link */}
              <p className="text-center text-white/90 text-[14px] mt-1 font-[650]">
                Already have an account? <Link to="/login" className="text-[#0ea5e9] hover:text-[#38bdf8] transition-colors ml-1">Login</Link>
              </p>
            </form>
          </div>
          ) : (
          <div className="px-[20px]">
            <div className="relative flex items-center justify-center mb-6" style={{ marginTop: '20px' }}>
              <button 
                type="button"
                onClick={() => { setStep(1); setError(''); setInfo(''); }}
                className="absolute left-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-10 h-10 bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 rounded-xl text-white/70 hover:text-white transition-all shadow-[0_4px_12px_rgba(0,0,0,0.1)]"
              >
                <ArrowLeft size={20} strokeWidth={2.5} />
              </button>
              <h2 className="text-white text-3xl md:text-4xl font-semibold tracking-wide font-sans m-0">
                Verification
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

            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleVerifyOtp}>
              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">OTP</label>
                <input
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

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  disabled={isSubmitting}
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  {isSubmitting ? 'PLEASE WAIT...' : 'Verify'}
                </Button>
              </div>

              <p
                onClick={handleResendOtp}
                className={`text-center text-white/70 text-[14px] mt-2 font-[650] tracking-wider transition-colors ${
                  resendCooldown > 0 || isSubmitting
                    ? 'opacity-50 cursor-not-allowed'
                    : 'cursor-pointer hover:text-white'
                }`}
              >
                {resendCooldown > 0 ? `RESEND CODE (${resendCooldown}s)` : 'RESEND CODE'}
              </p>
            </form>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
