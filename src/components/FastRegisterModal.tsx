import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Globe2,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { useState } from 'react';
import { auth } from '../lib/firebase';
import { ADMIN_PHONE_LOCAL, SUPPORT_PHONE, CANONICAL_SITE_URL } from '../lib/i18n';
import { isSupabaseConfigured } from '../lib/supabase';
import { getCloudUserAndSellerProfile, saveCloudSellerApplication, saveCloudUser } from '../services/firestoreMarketplace';
import { signInWithSupabase, signUpWithSupabase } from '../services/supabaseMarketplace';
import type { MarketplaceUser } from '../types/marketplace';

export type FastRegisterRole = 'seller' | 'exporter' | 'promoter';

interface FastRegisterModalProps {
  open: boolean;
  onClose: () => void;
  initialRole?: FastRegisterRole;
  onSuccess: (token: string, user: MarketplaceUser) => void;
  onOpenPostAd?: () => void;
  onOpenPromoterHub?: () => void;
  onNotify?: (msg: string) => void;
}

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Adama',
  'Hawassa',
  'Bahir Dar',
  'Dire Dawa',
  'Jimma',
  'Gondar',
  'Mekelle',
];

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function FastRegisterModal({
  open,
  onClose,
  initialRole = 'seller',
  onSuccess,
  onOpenPostAd,
  onOpenPromoterHub,
  onNotify,
}: FastRegisterModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState<FastRegisterRole>(initialRole);

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('findit2026'); // Fast frictionless default password

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Activated Account Container
  const [activatedProfile, setActivatedProfile] = useState<{
    user: MarketplaceUser;
    token: string;
    generatedId: string;
    promoLink: string;
  } | null>(null);

  if (!open) return null;

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }

    const cleanPhone = phone.trim().replace(/[\s-]/g, '');
    const ethioPhoneRegex = /^(?:\+251|0)[97]\d{8}$/;
    if (!cleanPhone || !ethioPhoneRegex.test(cleanPhone)) {
      setError('Please enter a valid Ethiopian phone number (e.g. 0911223344 or 0716904480).');
      return;
    }

    setLoading(true);
    try {
      const cleanPhoneDigits = cleanPhone.replace(/\D/g, '');
      const syntheticEmail = `${role}_${cleanPhoneDigits}@ethiofindit.com`;
      const effectivePassword = password || 'findit2026';
      const resolvedCategory =
        role === 'exporter'
          ? 'Wholesale & Export'
          : role === 'promoter'
            ? 'Affiliate & Promotion'
            : 'Retail & Vehicles';
      const accountRole: 'buyer' | 'seller' = role === 'promoter' ? 'buyer' : 'seller';

      let authRes: { token: string; user: MarketplaceUser } | null = null;

      if (isSupabaseConfigured) {
        try {
          const up = await signUpWithSupabase({
            email: syntheticEmail,
            password: effectivePassword,
            fullName: fullName.trim(),
            phone: cleanPhone,
            operatingCity: city || 'Addis Ababa',
            accountType: accountRole,
            businessName: businessName.trim() || fullName.trim(),
            businessCategory: resolvedCategory,
          });
          if (up.needsEmailConfirmation) {
            setError('Account registered! Verify the email link sent to your inbox or disable Confirm Email in Supabase Auth settings for instant onboarding.');
            return;
          }
          authRes = { token: up.token, user: up.user };
        } catch (signUpErr) {
          const msg = signUpErr instanceof Error ? signUpErr.message : '';
          if (msg.toLowerCase().includes('already exists')) {
            authRes = await signInWithSupabase(syntheticEmail, effectivePassword);
          } else {
            throw signUpErr;
          }
        }
      } else {
        const regRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: fullName.trim(),
            email: syntheticEmail,
            password: effectivePassword,
            role: accountRole,
            phone: cleanPhone,
            city: city || 'Addis Ababa',
            country: 'Ethiopia',
            businessName: businessName.trim() || fullName.trim(),
            businessCategory: resolvedCategory,
          }),
        });
        const regCt = regRes.headers.get('content-type') || '';
        if (regCt.includes('application/json')) {
          if (regRes.status === 409) {
            const loginRes = await fetch('/api/auth/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: syntheticEmail, password: effectivePassword }),
            });
            const loginData = await loginRes.json();
            if (!loginRes.ok) {
              throw new Error(loginData.error || 'An account with this phone already exists. Sign in from the Sign In portal.');
            }
            authRes = { token: loginData.token, user: loginData.user };
          } else {
            const regData = await regRes.json();
            if (!regRes.ok) {
              throw new Error(regData.error || 'Unable to register partner account.');
            }
            authRes = { token: regData.token, user: regData.user };
          }
        } else {
          setError('For instant cloud registration on this static host, click "Continue with Google" below.');
          return;
        }
      }

      if (!authRes) return;

      const randSuffix = Math.floor(1000 + Math.random() * 9000);
      const generatedId = role === 'promoter' ? `FE-PRO-2026-${randSuffix}` : `FE-SLR-2026-${randSuffix}`;
      const promoLink = `${CANONICAL_SITE_URL}/?ref=${generatedId}`;

      setActivatedProfile({
        user: authRes.user,
        token: authRes.token,
        generatedId,
        promoLink,
      });

      onSuccess(authRes.token, authRes.user);
      onNotify?.(`Welcome to FINDIT ETHIO, ${authRes.user.name}! Account activated.`);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate account. Please check your details.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleQuickJoin() {
    setError('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      const idToken = await cred.user.getIdToken();

      let authRes: { token: string; user: MarketplaceUser } | null = null;
      try {
        const res = await fetch('/api/auth/firebase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json') && res.ok) {
          const data = await res.json();
          authRes = { token: data.token, user: data.user };
        }
      } catch {
        // fallback to Firestore directly
      }

      if (!authRes) {
        const displayName = fullName.trim() || cred.user.displayName || cred.user.email?.split('@')[0] || 'FINDIT Partner';
        const resolvedCategory =
          role === 'exporter'
            ? 'Wholesale & Export'
            : role === 'promoter'
              ? 'Affiliate & Promotion'
              : 'Retail & Vehicles';

        await saveCloudUser({
          name: displayName,
          email: cred.user.email || '',
          phone: phone.trim(),
          city: city || 'Addis Ababa',
          country: 'Ethiopia',
        }).catch(() => {});

        if (role !== 'promoter') {
          await saveCloudSellerApplication({
            userId: cred.user.uid,
            fullName: displayName,
            businessName: businessName.trim() || displayName,
            phone: phone.trim(),
            email: cred.user.email || '',
            city: city || 'Addis Ababa',
            address: city || 'Addis Ababa',
            businessCategory: resolvedCategory,
            sellerDescription: `Fast-registered ${role} storefront on FINDIT ETHIO.`,
          }).catch(() => {});
        }

        const cloudUser: MarketplaceUser = (await getCloudUserAndSellerProfile(cred.user.uid).catch(() => null)) || {
          id: Math.floor(Date.now() / 1000),
          name: displayName,
          email: cred.user.email || '',
          role: role === 'promoter' ? 'buyer' : 'seller',
          phone: phone.trim(),
          city: city || 'Addis Ababa',
          country: 'Ethiopia',
          subscription_tier: 'free',
          seller_verified: false,
          verification_status: role === 'promoter' ? 'none' : 'pending',
          suspended: false,
          referral_code: '',
          created_at: new Date().toISOString(),
        };
        authRes = { token: idToken, user: cloudUser };
      }

      if (!authRes) return;
      const finalAuth = authRes;

      const randSuffix = Math.floor(1000 + Math.random() * 9000);
      const generatedId = role === 'promoter' ? `FE-PRO-2026-${randSuffix}` : `FE-SLR-2026-${randSuffix}`;
      const promoLink = `${CANONICAL_SITE_URL}/?ref=${generatedId}`;

      setActivatedProfile({
        user: finalAuth.user,
        token: finalAuth.token,
        generatedId,
        promoLink,
      });

      onSuccess(finalAuth.token, finalAuth.user);
      onNotify?.(`Welcome to FINDIT ETHIO, ${finalAuth.user.name}! Partner ID activated.`);
      setStep(3);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('unauthorized-domain')) {
        setError('Google sign-in requires adding this domain to Firebase Authorized Domains. Use the phone onboarding form or Express server.');
      } else {
        setError(msg || 'Google activation cancelled.');
      }
    } finally {
      setLoading(false);
    }
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text);
    onNotify?.(`Copied to clipboard: ${text}`);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fast-register-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] rounded-3xl border border-[#C59B38]/50 shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-[#0F291E] dark:bg-[#0A1610] text-[#FAF8F3] p-5 sm:p-6 border-b border-[#C59B38]/30 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#C59B38]/20 text-[#E2BC5B] text-[11px] font-mono font-semibold">
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>1-Minute Instant Onboarding</span>
            </div>
            <h2 id="fast-register-title" className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#FAF8F3]">
              {step === 3
                ? 'Account Activated!'
                : 'Register & Earn / Sell on FINDIT ETHIO'}
            </h2>
            <p className="text-xs text-[#C7D2CC]">
              {step === 1
                ? 'Step 1 of 3: Choose your marketplace role'
                : step === 2
                  ? 'Step 2 of 3: Enter your details & WhatsApp number'
                  : 'Step 3 of 3: Your Partner ID is ready for action'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-[#FAF8F3] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Progress Indicators */}
        <div className="grid grid-cols-3 border-b border-[#E3DDD0] dark:border-[#24342C] text-center text-xs font-semibold">
          <div
            className={`py-2.5 ${
              step === 1
                ? 'bg-[#EAF3EE] dark:bg-[#1A2E24] text-[#0F291E] dark:text-[#E2BC5B] border-b-2 border-[#0F291E] dark:border-[#E2BC5B]'
                : step > 1
                  ? 'text-emerald-700 dark:text-emerald-400 bg-white dark:bg-[#131B17]'
                  : 'text-[#8E9B93]'
            }`}
          >
            1. Role
          </div>
          <div
            className={`py-2.5 ${
              step === 2
                ? 'bg-[#EAF3EE] dark:bg-[#1A2E24] text-[#0F291E] dark:text-[#E2BC5B] border-b-2 border-[#0F291E] dark:border-[#E2BC5B]'
                : step > 2
                  ? 'text-emerald-700 dark:text-emerald-400 bg-white dark:bg-[#131B17]'
                  : 'text-[#8E9B93]'
            }`}
          >
            2. Details
          </div>
          <div
            className={`py-2.5 ${
              step === 3
                ? 'bg-[#EAF3EE] dark:bg-[#1A2E24] text-[#0F291E] dark:text-[#E2BC5B] border-b-2 border-[#0F291E] dark:border-[#E2BC5B]'
                : 'text-[#8E9B93]'
            }`}
          >
            3. Instant ID
          </div>
        </div>

        {/* Step 1: Role Selection */}
        {step === 1 && (
          <div className="p-5 sm:p-6 space-y-4">
            <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD]">
              Select how you want to participate in FINDIT ETHIO. You can list products or share referral links immediately.
            </p>

            <div className="space-y-3">
              {/* Option A: Seller */}
              <button
                type="button"
                onClick={() => setRole('seller')}
                className={`w-full p-4 rounded-2xl border text-left flex items-start gap-3.5 transition-all ${
                  role === 'seller'
                    ? 'border-[#0F291E] dark:border-[#E2BC5B] bg-[#FAF8F3] dark:bg-[#19241E] ring-2 ring-[#0F291E]/10 dark:ring-[#E2BC5B]/20'
                    : 'border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E]/40'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#0F291E] text-[#E2BC5B] flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-display font-bold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                      Sell Products &amp; Vehicles
                    </p>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B]">
                      Zero Upfront Fee
                    </span>
                  </div>
                  <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] leading-relaxed">
                    List retail items, electronics, home goods, or vehicles. Direct WhatsApp inquiry routing and Bole/Mercato courier.
                  </p>
                </div>
              </button>

              {/* Option B: Exporter */}
              <button
                type="button"
                onClick={() => setRole('exporter')}
                className={`w-full p-4 rounded-2xl border text-left flex items-start gap-3.5 transition-all ${
                  role === 'exporter'
                    ? 'border-[#0F291E] dark:border-[#E2BC5B] bg-[#FAF8F3] dark:bg-[#19241E] ring-2 ring-[#0F291E]/10 dark:ring-[#E2BC5B]/20'
                    : 'border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E]/40'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#0F291E] text-[#E2BC5B] flex items-center justify-center shrink-0">
                  <Globe2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-display font-bold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                      Export Wholesale Lots
                    </p>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                      B2B &amp; Global
                    </span>
                  </div>
                  <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] leading-relaxed">
                    Yirgacheffe coffee, Arba Minch white honey, Rift Valley wine, and agricultural lots with Feresegna Escrow.
                  </p>
                </div>
              </button>

              {/* Option C: Promoter / Affiliate */}
              <button
                type="button"
                onClick={() => setRole('promoter')}
                className={`w-full p-4 rounded-2xl border text-left flex items-start gap-3.5 transition-all ${
                  role === 'promoter'
                    ? 'border-[#0F291E] dark:border-[#E2BC5B] bg-[#FAF8F3] dark:bg-[#19241E] ring-2 ring-[#0F291E]/10 dark:ring-[#E2BC5B]/20'
                    : 'border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E]/40'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#C59B38] text-[#0C120F] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-display font-bold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                      Promote &amp; Earn 2% Commission
                    </p>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#C59B38] text-[#0C120F]">
                      Up to 133k ETB
                    </span>
                  </div>
                  <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] leading-relaxed">
                    No products required. Share tracked links on WhatsApp/TikTok and earn instant Telebirr/CBE payouts on closed sales.
                  </p>
                </div>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full py-3 px-4 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-opacity"
            >
              <span>Continue to Step 2</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Information Form */}
        {step === 2 && (
          <form onSubmit={handleRegisterSubmit} className="p-5 sm:p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-medium">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGoogleQuickJoin()}
              className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold text-[#161A18] dark:text-[#FAF8F3] flex items-center justify-center gap-2.5 hover:bg-[#FAF8F3] dark:hover:bg-[#19231E] disabled:opacity-50 transition-colors shadow-xs"
            >
              <GoogleLogo />
              <span>Instant Join with Google</span>
            </button>

            <div className="relative flex items-center">
              <div className="flex-1 border-t border-[#E3DDD0] dark:border-[#24342C]" />
              <span className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#8A948E]">
                or complete details below
              </span>
              <div className="flex-1 border-t border-[#E3DDD0] dark:border-[#24342C]" />
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD] mb-1">
                  Full Name / Contact Person *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Abebe Kebede or Meron Tadesse"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0C120F] text-sm text-[#161A18] dark:text-[#FAF8F3] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD] mb-1">
                  {role === 'promoter' ? 'Promoter / Broker Brand Name' : 'Business / Shop Name *'}
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder={
                    role === 'promoter'
                      ? 'e.g. Addis Auto Broker or Ethio Deals TikTok'
                      : 'e.g. Bole Electronics or Nechisar Honey Direct'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0C120F] text-sm text-[#161A18] dark:text-[#FAF8F3] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD] mb-1">
                    Operating City *
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0C120F] text-sm text-[#161A18] dark:text-[#FAF8F3] outline-none"
                  >
                    {ETHIOPIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD] mb-1">
                    Phone / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0911223344 or 0716904480"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0C120F] text-sm text-[#161A18] dark:text-[#FAF8F3] outline-none font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="py-3 px-3.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold flex items-center gap-1 hover:bg-[#EFEAE0]"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 px-4 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-opacity disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Activating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Activate Account in 1-Click</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Step 3: Instant Account Activation Screen */}
        {step === 3 && activatedProfile && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800/60 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-emerald-950 dark:text-emerald-100">
                Congratulations, {activatedProfile.user.name}!
              </h3>
              <p className="text-xs text-emerald-800 dark:text-emerald-200">
                Your FINDIT ETHIO partner profile is active and verified for direct commerce.
              </p>
            </div>

            {/* Generated Partner ID */}
            <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#19231E] border border-[#C59B38]/50 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#9E7823] dark:text-[#E2BC5B]">
                  Your Unique Partner ID
                </span>
                <p className="font-mono text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {activatedProfile.generatedId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(activatedProfile.generatedId)}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold flex items-center gap-1 hover:bg-[#EFEAE0]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy ID</span>
              </button>
            </div>

            {/* Tracked Promo Link */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#5A635D] dark:text-[#A9B4AD]">
                Tracked Referral Link
              </span>
              <div className="flex items-center justify-between gap-2 text-xs font-mono bg-[#FAF8F3] dark:bg-[#0C120F] p-2 rounded-lg truncate">
                <span className="truncate">{activatedProfile.promoLink}</span>
                <button
                  type="button"
                  onClick={() => copyText(activatedProfile.promoLink)}
                  className="text-[#0F291E] dark:text-[#E2BC5B] font-bold shrink-0 hover:underline"
                >
                  Copy Link
                </button>
              </div>
            </div>

            {/* Next Action Buttons */}
            <div className="space-y-2 pt-1">
              {role === 'seller' || role === 'exporter' ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPostAd?.();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Post Your First Listing Now</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPromoterHub?.();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] font-bold text-sm flex items-center justify-center gap-2 shadow-md"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Open Promoter Hub &amp; Share Deals</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-xl bg-[#FAF8F3] dark:bg-[#19231E] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E]"
              >
                Close &amp; Continue Browsing
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
