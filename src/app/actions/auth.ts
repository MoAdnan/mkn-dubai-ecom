"use server";

import crypto from "crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  AUTH_COOKIE_NAME,
  isValidUuid,
  type AuthUser,
  type UserRole,
} from "@/lib/services/auth-service";
import { signSessionToken, verifySessionToken } from "@/lib/services/session";
import { createClient, createAdminClient } from "@/lib/supabase/server";

function getCookieOptions() {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  };
}

export async function getCurrentUserAction(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(AUTH_COOKIE_NAME);

  if (!sessionCookie?.value) {
    return null;
  }

  // Strictly verify cryptographic HMAC signature (blocks forged/raw cookies)
  const verifiedUser = verifySessionToken(sessionCookie.value);
  if (!verifiedUser || !isValidUuid(verifiedUser.id)) {
    return null;
  }

  const user: AuthUser = { ...verifiedUser };

  // Fetch the freshest live profile from Supabase database
  try {
    const supabase = createAdminClient();
    const { data: profile } = await (supabase.from("profiles") as any)
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (profile) {
      if (profile.is_blocked) {
        return null;
      }
      user.name = profile.full_name || user.name;
      user.phone = profile.phone || user.phone;
      user.role = (profile.role as UserRole) || user.role;
      user.companyName = profile.company_name || user.companyName;
      user.trn = profile.trn || user.trn;
    }
  } catch {
    // Gracefully continue with verified signed session data if DB momentarily unreachable
  }

  return user;
}

export async function loginAction(
  email: string,
  password?: string
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return { success: false, error: "Please provide a valid email address." };
  }
  if (!password || password.length === 0) {
    return { success: false, error: "Please enter your password." };
  }

  const normalizedEmail = email.toLowerCase().trim();

  try {
    const supabaseClient = await createClient();
    const { data: authData, error: authErr } = await supabaseClient.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (authErr || !authData?.user) {
      return {
        success: false,
        error: "Invalid email or password. Please check your credentials or create an account.",
      };
    }

    const adminClient = createAdminClient();
    const { data: profile } = await (adminClient.from("profiles") as any)
      .select("*")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (profile?.is_blocked) {
      return {
        success: false,
        error: "Your account has been suspended. Please contact MKN Dubai support.",
      };
    }

    const meta = authData.user.user_metadata || {};
    const resolvedName =
      profile?.full_name || meta.full_name || normalizedEmail.split("@")[0];
    const resolvedPhone = profile?.phone || meta.phone || "";
    const resolvedRole = (profile?.role as UserRole) || "customer";

    // Ensure profile record exists in public.profiles for FK references (addresses, orders)
    if (!profile) {
      await (adminClient.from("profiles") as any).upsert({
        id: authData.user.id,
        email: authData.user.email || normalizedEmail,
        full_name: resolvedName,
        phone: resolvedPhone,
        role: "customer",
        company_name: meta.company_name || null,
        trn: meta.trn || null,
        is_blocked: false,
        updated_at: new Date().toISOString(),
      });
    }

    const user: AuthUser = {
      id: authData.user.id,
      name: resolvedName,
      email: authData.user.email || normalizedEmail,
      phone: resolvedPhone,
      role: resolvedRole,
      companyName: profile?.company_name || meta.company_name || undefined,
      trn: profile?.trn || meta.trn || undefined,
      emirate: meta.emirate || "Dubai",
    };

    const cookieStore = await cookies();
    cookieStore.set(AUTH_COOKIE_NAME, signSessionToken(user), getCookieOptions());

    revalidatePath("/admin");
    revalidatePath("/account");
    revalidatePath("/checkout");
    revalidatePath("/");

    return { success: true, user };
  } catch (err: any) {
    console.error("Authentication error:", err?.message);
    return {
      success: false,
      error: "Authentication service error. Please try again.",
    };
  }
}

export interface RegisterUserInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  emirate?: string;
  area?: string;
  streetAddress?: string;
  buildingName?: string;
  apartmentNumber?: string;
  isB2B?: boolean;
  companyName?: string;
  trn?: string;
}

export async function registerUserAction(
  input: RegisterUserInput
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  const cleanName = input.fullName?.trim() || "";
  const normalizedEmail = input.email?.toLowerCase().trim() || "";
  const cleanPhone = input.phone?.trim() || "";
  const phoneDigits = cleanPhone.replace(/\D/g, "");

  if (cleanName.length < 3 || !/^[a-zA-Z\s'.\-]+$/.test(cleanName)) {
    return {
      success: false,
      error: "Please enter your full legal name (letters only, minimum 3 characters).",
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { success: false, error: "Please enter a valid email address." };
  }
  if (/[a-zA-Z]/.test(cleanPhone) || phoneDigits.length < 9 || phoneDigits.length > 15 || cleanPhone.includes("0000000")) {
    return {
      success: false,
      error: "Please enter a valid UAE mobile phone number (numbers only, e.g. 056 103 6858).",
    };
  }
  if (!input.password || input.password.length < 6) {
    return { success: false, error: "Password must be at least 6 characters long." };
  }
  if (input.isB2B && input.trn && !/^\d{15}$/.test(input.trn.trim())) {
    return { success: false, error: "UAE TRN must be exactly 15 numeric digits." };
  }

  const emirate = input.emirate || "Dubai";

  try {
    const supabase = createAdminClient();

    // 1. Check if profile or auth user already exists — NEVER overwrite an existing user's password!
    const { data: existingProfile } = await (supabase.from("profiles") as any)
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      return {
        success: false,
        error: "An account with this email already exists. Please sign in instead.",
      };
    }

    const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
      email: normalizedEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: cleanName,
        phone: cleanPhone,
        emirate,
        company_name: input.isB2B ? input.companyName?.trim() : null,
        trn: input.isB2B ? input.trn?.trim() : null,
      },
    });

    if (authErr || !authData?.user) {
      const msg = authErr?.message?.toLowerCase() || "";
      if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
        return {
          success: false,
          error: "An account with this email already exists. Please sign in instead.",
        };
      }
      return {
        success: false,
        error: authErr?.message || "Failed to register account. Please try again.",
      };
    }

    const userId = authData.user.id;

    // 2. Persist profile directly in Supabase 'profiles' table
    const { error: profileErr } = await (supabase.from("profiles") as any).upsert({
      id: userId,
      email: normalizedEmail,
      full_name: cleanName,
      phone: cleanPhone,
      role: "customer",
      company_name: input.isB2B ? input.companyName?.trim() || null : null,
      trn: input.isB2B ? input.trn?.trim() || null : null,
      is_blocked: false,
      updated_at: new Date().toISOString(),
    });

    if (profileErr) {
      console.warn("Supabase profiles upsert note:", profileErr);
    }

    // 3. Persist real UAE delivery address if provided during signup
    if (input.area?.trim() && input.streetAddress?.trim()) {
      const { error: addrErr } = await (supabase.from("addresses") as any).insert({
        id: crypto.randomUUID(),
        user_id: userId,
        recipient_name: cleanName,
        phone: cleanPhone,
        emirate,
        area: input.area.trim(),
        street_address: input.streetAddress.trim(),
        building_name: input.buildingName?.trim() || null,
        apartment_number: input.apartmentNumber?.trim() || null,
        is_default: true,
      });
      if (addrErr) {
        console.warn("Supabase address insert note during register:", addrErr);
      }
    }

    // 4. Establish signed authenticated session cookie
    const newUser: AuthUser = {
      id: userId,
      name: cleanName,
      email: normalizedEmail,
      phone: cleanPhone,
      role: "customer",
      companyName: input.isB2B ? input.companyName?.trim() : undefined,
      trn: input.isB2B ? input.trn?.trim() : undefined,
      emirate,
    };

    const cookieStore = await cookies();
    cookieStore.set(AUTH_COOKIE_NAME, signSessionToken(newUser), getCookieOptions());

    revalidatePath("/account");
    revalidatePath("/account/addresses");
    revalidatePath("/checkout");
    revalidatePath("/admin/customers");
    revalidatePath("/");

    return { success: true, user: newUser };
  } catch (err: any) {
    console.error("Registration error:", err);
    return {
      success: false,
      error: err?.message || "Failed to create account. Please try again.",
    };
  }
}

export interface UpdateProfileInput {
  name: string;
  phone: string;
  emirate?: string;
  companyName?: string;
  trn?: string;
  newPassword?: string;
}

export async function updateUserProfileAction(
  input: UpdateProfileInput
): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
  const current = await getCurrentUserAction();
  if (!current) {
    return { success: false, error: "Authentication required to update profile." };
  }

  if (!input.name || input.name.trim().length < 2) {
    return { success: false, error: "Please enter a valid name." };
  }
  const cleanPhone = input.phone?.trim() || "";
  const phoneDigits = cleanPhone.replace(/\D/g, "");
  if (/[a-zA-Z]/.test(cleanPhone) || phoneDigits.length < 9 || cleanPhone.includes("0000000")) {
    return { success: false, error: "Please enter a valid UAE mobile phone number." };
  }

  const updatedUser: AuthUser = {
    ...current,
    name: input.name.trim(),
    phone: cleanPhone,
    emirate: input.emirate || current.emirate,
    companyName: input.companyName?.trim() || current.companyName,
    trn: input.trn?.trim() || current.trn,
  };

  try {
    const supabase = createAdminClient();

    if (input.newPassword) {
      if (input.newPassword.length < 6) {
        return { success: false, error: "New password must be at least 6 characters." };
      }
      await supabase.auth.admin.updateUserById(current.id, {
        password: input.newPassword,
        user_metadata: {
          full_name: updatedUser.name,
          phone: updatedUser.phone,
          emirate: updatedUser.emirate,
        },
      });
    }

    await (supabase.from("profiles") as any).upsert({
      id: current.id,
      email: current.email,
      full_name: updatedUser.name,
      phone: updatedUser.phone,
      role: updatedUser.role,
      company_name: updatedUser.companyName || null,
      trn: updatedUser.trn || null,
      updated_at: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error("Update profile error:", err);
    return { success: false, error: "Failed to save profile changes." };
  }

  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE_NAME, signSessionToken(updatedUser), getCookieOptions());

  revalidatePath("/account");
  revalidatePath("/account/orders");
  revalidatePath("/checkout");
  revalidatePath("/admin/customers");
  revalidatePath("/");

  return { success: true, user: updatedUser };
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE_NAME);

  try {
    const supabaseClient = await createClient();
    await supabaseClient.auth.signOut();
  } catch {}

  revalidatePath("/admin");
  revalidatePath("/account");
  revalidatePath("/account/login");
  revalidatePath("/checkout");
  revalidatePath("/");
}

// -------------------------------------------------------------
// UAE MOBILE PHONE NORMALIZATION & STRICT OTP (ONLY WHEN SMS CONFIGURED)
// -------------------------------------------------------------

export async function normalizeUaePhoneAction(phone: string): Promise<string> {
  return normalizeUaePhone(phone);
}

function normalizeUaePhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  if (cleaned.startsWith("00971")) {
    cleaned = "+" + cleaned.slice(2);
  } else if (cleaned.startsWith("971")) {
    cleaned = "+" + cleaned;
  } else if (cleaned.startsWith("05")) {
    cleaned = "+971" + cleaned.slice(1);
  } else if (cleaned.startsWith("5") && cleaned.length === 9) {
    cleaned = "+971" + cleaned;
  } else if (!cleaned.startsWith("+")) {
    cleaned = "+971" + cleaned;
  }
  return cleaned;
}

export async function sendPhoneOtpAction(
  phone: string
): Promise<{ success: boolean; formattedPhone?: string; message?: string; error?: string }> {
  if (!phone || phone.trim().length < 7) {
    return { success: false, error: "Please enter a valid UAE mobile phone number." };
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioPhone = process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_FROM_NUMBER;

  if (!twilioSid || !twilioToken || !twilioPhone) {
    return {
      success: false,
      error: "SMS OTP delivery is not configured. Please sign in or register using Email & Password.",
    };
  }

  const normalized = normalizeUaePhone(phone);
  if (!normalized.startsWith("+971") || normalized.length < 12) {
    return {
      success: false,
      error: "Please enter a valid UAE mobile number (e.g. +971 50 123 4567).",
    };
  }

  const code = crypto.randomInt(100000, 999999).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000;

  const secret = process.env.AUTH_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const payload = Buffer.from(JSON.stringify({ phone: normalized, code, expiresAt })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");

  const cookieStore = await cookies();
  cookieStore.set("mkn_pending_otp", `${payload}.${sig}`, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
  });

  try {
    const basicAuth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
    const smsRes = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: normalized,
          From: twilioPhone,
          Body: `MKN DUBAI: Your verification code is ${code}. Valid for 10 minutes.`,
        }).toString(),
      }
    );

    if (!smsRes.ok) {
      return { success: false, error: "Failed to dispatch SMS verification code." };
    }
  } catch {
    return { success: false, error: "SMS gateway unreachable. Please use Email & Password." };
  }

  return {
    success: true,
    formattedPhone: normalized,
    message: `Verification code sent to ${normalized} via SMS.`,
  };
}

export interface VerifyPhoneOtpInput {
  phone: string;
  otp: string;
  fullName?: string;
  emirate?: string;
  isB2B?: boolean;
  companyName?: string;
  trn?: string;
}

export async function verifyPhoneOtpAndAuthAction(
  input: VerifyPhoneOtpInput
): Promise<{ success: boolean; user?: AuthUser; isNewUser?: boolean; error?: string }> {
  if (!input.phone || !input.otp || input.otp.trim().length !== 6) {
    return { success: false, error: "Phone number and 6-digit OTP code are required." };
  }

  const normalized = normalizeUaePhone(input.phone);
  const cookieStore = await cookies();
  const pendingCookie = cookieStore.get("mkn_pending_otp")?.value;

  if (!pendingCookie || !pendingCookie.includes(".")) {
    return { success: false, error: "No pending verification code found. Please request a new code." };
  }

  const [payload, sig] = pendingCookie.split(".");
  const secret = process.env.AUTH_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");

  if (
    sig.length !== expectedSig.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
  ) {
    return { success: false, error: "Invalid verification session." };
  }

  let cookieRecord: { phone: string; code: string; expiresAt: number } | null = null;
  try {
    cookieRecord = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
  } catch {
    return { success: false, error: "Malformed verification session." };
  }

  if (
    !cookieRecord ||
    cookieRecord.phone !== normalized ||
    cookieRecord.code !== input.otp.trim() ||
    Date.now() >= cookieRecord.expiresAt
  ) {
    return {
      success: false,
      error: "Invalid or expired verification code.",
    };
  }

  cookieStore.delete("mkn_pending_otp");

  const cleanPhoneDigits = normalized.replace(/\+/g, "");
  const defaultEmail = `${cleanPhoneDigits}@phone.mkn-dubai.ae`;
  const emirate = input.emirate || "Dubai";
  let userId = "";
  let userFullName = input.fullName?.trim() || "UAE Verified Shopper";
  let isNewUser = false;
  let existingRole: UserRole = "customer";
  let userEmail = defaultEmail;

  const supabase = createAdminClient();
  const { data: existingProfile } = await (supabase.from("profiles") as any)
    .select("*")
    .eq("phone", normalized)
    .maybeSingle();

  if (existingProfile) {
    userId = existingProfile.id;
    userFullName = existingProfile.full_name || userFullName;
    userEmail = existingProfile.email || defaultEmail;
    existingRole = (existingProfile.role as UserRole) || "customer";
  } else {
    isNewUser = true;
    const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
      phone: normalized,
      phone_confirm: true,
      email: defaultEmail,
      email_confirm: true,
      user_metadata: { full_name: userFullName, phone: normalized, phone_verified: true, emirate },
    });

    if (authErr || !authData?.user) {
      return { success: false, error: "Failed to register verified phone profile." };
    }
    userId = authData.user.id;

    await (supabase.from("profiles") as any).upsert({
      id: userId,
      email: userEmail,
      full_name: userFullName,
      phone: normalized,
      role: "customer",
      company_name: input.isB2B ? input.companyName?.trim() || null : null,
      trn: input.isB2B ? input.trn?.trim() || null : null,
      is_blocked: false,
      updated_at: new Date().toISOString(),
    });
  }

  const authenticatedUser: AuthUser = {
    id: userId,
    name: userFullName,
    email: userEmail,
    phone: normalized,
    role: existingRole,
    emirate,
    isPhoneVerified: true,
    companyName: input.companyName?.trim(),
    trn: input.trn?.trim(),
  };

  cookieStore.set(AUTH_COOKIE_NAME, signSessionToken(authenticatedUser), getCookieOptions());

  revalidatePath("/account");
  revalidatePath("/checkout");
  revalidatePath("/admin/customers");
  revalidatePath("/");

  return { success: true, user: authenticatedUser, isNewUser };
}
