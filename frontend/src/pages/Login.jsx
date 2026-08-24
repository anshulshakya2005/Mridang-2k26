import React, { useState } from 'react';
import { EyeOff, Eye, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Button } from '../components/ui/Button';

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState(1);

  return (
    <div className="relative min-h-screen w-full flex flex-col pt-48 pb-12 font-sans">
      <Navbar />

      {/* Container for the form */}
      <div className="flex-1 flex items-center justify-center px-4 w-full h-full relative z-10 mt-16 lg:mt-24 animate-page-in">
        {/* Glassmorphism Card */}
        <div className={`w-full ${step === 1 ? 'max-w-[450px]' : 'max-w-[420px]'} bg-[#1a0a10]/80 backdrop-blur-2xl border-[2px] border-white/80 rounded-[20px] py-8 md:py-10 shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all duration-300`}>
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
                LOGIN
              </h2>
            </div>

            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={(e) => { e.preventDefault(); setStep(2); }}>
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
                  <span className="text-white/80 hover:text-white text-[13px] font-[650] cursor-pointer transition-colors">Forgot Password?</span>
                </div>
              </div>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  Login
                </Button>
              </div>
            </form>
          </div>
          ) : (
          <div className="px-[20px]">
            <div className="relative flex items-center justify-center mb-6" style={{ marginTop: '20px' }}>
              <button 
                type="button"
                onClick={() => setStep(1)}
                className="absolute left-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-10 h-10 bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 rounded-xl text-white/70 hover:text-white transition-all shadow-[0_4px_12px_rgba(0,0,0,0.1)]"
              >
                <ArrowLeft size={20} strokeWidth={2.5} />
              </button>
              <h2 className="text-white text-3xl md:text-4xl font-semibold tracking-wide font-sans m-0">
                Verification
              </h2>
            </div>

            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={(e) => e.preventDefault()}>
              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">OTP</label>
                <input
                  type="text"
                  maxLength="4"
                  placeholder="0 0 0 0"
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[16px] font-[650] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors text-center tracking-[0.5em]"
                />
              </div>

              <div className="flex justify-center mt-2">
                <Button
                  variant="register"
                  type="submit"
                  className="!w-full !h-[45px] text-lg rounded-[6px] register-full-width"
                >
                  Verify
                </Button>
              </div>

              <p className="text-center text-white/70 text-[14px] mt-2 font-[650] tracking-wider cursor-pointer hover:text-white transition-colors">
                RESEND CODE
              </p>
            </form>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
