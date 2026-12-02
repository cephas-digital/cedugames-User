import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Bt from "../../assets/bt-mobile.jpg";
import { BrandLogo } from "../../components/Brand";
import Text from "../../components/text";
import Input from "../../components/input";
import PasswordInput from "../../components/passwordInput";
import PasswordStrength from "../../components/passwordStrength";
import { apiRequest } from "../../services/api";

const initialForm = { name: "", username: "", email: "", phone: "", age: "", password: "", confirmPassword: "", referralCode: "" };

const Signup = () => {
  const navigate = useNavigate();
  const { state: navigationState } = useLocation();
  const returnTo = navigationState?.returnTo;
  const [form, setForm] = useState(() => ({ ...initialForm, referralCode: (new URLSearchParams(window.location.search).get("ref") || new URLSearchParams(window.location.search).get("referral") || "").trim().toUpperCase() }));
  const [referralsEnabled, setReferralsEnabled] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => { apiRequest("/referrals/status").then((result) => setReferralsEnabled(Boolean(result.isEnabled))).catch(() => setReferralsEnabled(false)); }, []);
  const update = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    if (event.target.name === "email") setError("");
  };
  const passwordsMismatch = form.confirmPassword.length > 0 && form.password !== form.confirmPassword;
  const valid = form.name.trim().length >= 2 && form.username.trim().length >= 3 && form.email.trim() && form.phone.trim().length >= 7 && Number(form.age) >= 1 && Number(form.age) <= 130 && form.password.length >= 8 && form.password.length <= 128 && form.password === form.confirmPassword;

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (form.password.length < 8 || form.password.length > 128) return setError("Use a password between 8 and 128 characters.");
    if (form.password !== form.confirmPassword) return setError("Passwords do not match.");
    setLoading(true);
    try {
      const data = await apiRequest("/auth/user/register", {
        method: "POST",
        body: JSON.stringify({ name: form.name, username: form.username, email: form.email, phone: form.phone, age: Number(form.age), password: form.password, referralCode: form.referralCode.trim() }),
      });
      if (data.requiresVerification) {
        navigate("/verification", { state: {
          email: form.email,
          purpose: "register",
          returnTo,
          sentAt: data.verificationEmailSent ? Date.now() : 0,
          initialMessage: data.verificationEmailSent ? "A verification code was sent. Check your inbox and spam folder." : undefined,
          initialError: data.verificationEmailSent ? undefined : "The verification code could not be sent. Use Resend code to try again.",
        } });
      } else {
        navigate("/login", { replace: true, state: { message: data.message, email: form.email.trim().toLowerCase(), returnTo } });
      }
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-[100dvh] font-Nunito flex items-center justify-center bg-gray-100 p-4 sm:p-6" style={{ backgroundImage: `url(${Bt})`, backgroundSize: "cover", backgroundPosition: "center" }}>
      <div className="w-full max-w-5xl grid md:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
        <div className="signup-brand-panel bg-[#BF5AF2] rounded-t-2xl md:rounded-l-2xl md:rounded-tr-none w-full p-5 sm:p-8 grid justify-center items-center">
          <div><Text className="text-white font-medium" size="text-[32px]">Welcome to Cedu</Text><Text className="text-white mb-4 font-light">Cephas Educational Games</Text><Text className="text-white font-light">Where learning meets play.</Text></div>
          <BrandLogo className="mx-auto my-5 w-56" />
          <Text className="text-white mb-4 font-light">Join thousands of students learning through interactive challenges and fun adventures.</Text>
        </div>
        <div className="flex items-center rounded-b-2xl md:rounded-r-2xl md:rounded-bl-none justify-center bg-gray-50 p-5 sm:p-8 md:py-12">
          <form className="w-full max-w-md" onSubmit={submit}>
            <h2 className="text-2xl font-semibold mb-2">Create an account to get started</h2>
            <p className="text-gray-500 mb-6">Fill in your details to join the community. Email verification is optional; you can log in and use the app without it.</p>
            {error && <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600" role="alert">{error}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <Input label="Full name" name="name" value={form.name} onChange={update} required placeholder="Jane Doe" />
              <Input label="Username" name="username" value={form.username} onChange={update} required placeholder="janedoe123" />
              <Input label="Email" name="email" type="email" value={form.email} onChange={update} required placeholder="example@mail.com" />
              <Input label="Phone number" name="phone" type="tel" inputMode="numeric" value={form.phone} onChange={update} required placeholder="08012345678" />
              <Input label="Age" name="age" type="number" min="1" max="130" value={form.age} onChange={update} required placeholder="10" />
              {referralsEnabled && <Input label="Referral code (optional)" name="referralCode" value={form.referralCode} onChange={(event) => setForm((current) => ({ ...current, referralCode: event.target.value.toUpperCase() }))} placeholder="Enter your friend's code" />}
              <div><PasswordInput label="Create password" name="password" value={form.password} onChange={update} minLength={8} placeholder="At least 8 characters" /><PasswordStrength password={form.password} /></div>
              <PasswordInput label="Confirm password" name="confirmPassword" value={form.confirmPassword} onChange={update} minLength={8} placeholder="Repeat password" />
            </div>
            {passwordsMismatch && <p className="-mt-3 mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-600" role="alert">Passwords do not match. Enter the same password in both fields.</p>}
            <button type="submit" disabled={loading || !valid} className="w-full rounded-xl bg-[#BF5AF2] px-4 py-3 font-bold text-white transition hover:bg-[#a947dc] active:scale-[.98] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:opacity-100">{loading ? "Creating account..." : "Create account"}</button>
            <Link to="/login" state={{ returnTo }}><p className="text-center font-semibold text-sm mt-4">Already have an account? <span className="text-purple-600">Login</span></p></Link>
            <p className="mt-2 text-center text-sm text-slate-500">
              <Link className="font-semibold text-purple-700 underline decoration-purple-300 underline-offset-4 hover:text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-400" to="/privacy-policy">Privacy Policy</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
export default Signup;
