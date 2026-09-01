import React, { useState } from 'react';
import { EyeOff, Eye, ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import AuthModal from '../components/AuthModal';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ email: '', password: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  /* "Forgot Password?" opens AuthModal in its forgot flow rather than this page
     reimplementing the three OTP steps. That flow already exists there and is
     already wired to the reset endpoints, so duplicating it would mean two
     implementations of a password reset to keep in sync. */
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await login(form.email, form.password);
      navigate('/');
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
        <div className="w-full max-w-[450px] bg-[#1a0a10]/80 backdrop-blur-2xl border-[2px] border-white/80 rounded-[20px] py-8 md:py-10 shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all duration-300">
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

            {error && (
              <p className="text-center text-[13px] font-[600] px-[16px] mb-2 text-red-400">
                {error}
              </p>
            )}

            <form className="flex flex-col gap-4 px-[16px]" style={{ padding: '10px 20px' }} onSubmit={handleSubmit}>
              <div className="flex flex-col gap-1.5">
                <label className="text-white/90 text-[15px] font-[650]">Email</label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleFieldChange}
                  placeholder="example@gmail.com"
                  required
                  className="w-full h-[45px] bg-[#380b12]/80 border border-white/50 rounded-[6px] !px-2 text-white/90 text-[15px] font-[650] placeholder:text-white/40 focus:outline-none focus:border-white transition-colors"
                />
              </div>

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
                  {/* A real <button>, not the <span> this used to be. That span
                      carried cursor-pointer and a hover colour but no handler, so
                      it advertised itself as clickable and did nothing - and being
                      a span it was also unreachable by keyboard. type="button"
                      matters: this sits inside the login <form>, so without it the
                      default "submit" would fire a login attempt. */}
                  <button
                    type="button"
                    onClick={() => setIsForgotModalOpen(true)}
                    className="bg-transparent border-0 p-0 text-white/80 hover:text-white text-[13px] font-[650] cursor-pointer transition-colors focus:outline-none focus-visible:underline"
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
                  {isSubmitting ? 'PLEASE WAIT...' : 'Login'}
                </Button>
              </div>

              <p className="text-center text-white/90 text-[14px] mt-1 font-[650]">
                Don't have an account? <Link to="/signup" className="text-[#0ea5e9] hover:text-[#38bdf8] transition-colors ml-1">Sign Up</Link>
              </p>
            </form>
          </div>
        </div>
      </div>

      <AuthModal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
        initialMode="forgot"
      />
    </div>
  );
}
