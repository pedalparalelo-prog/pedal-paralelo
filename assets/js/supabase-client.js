import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Configurações públicas. As permissões são protegidas pelo banco.
const supabaseUrl = "https://jpvprbxsqmazdjfxfyfb.supabase.co";
const supabasePublishableKey = "sb_publishable_InDJUak6t43tvY7piHfssQ_qkTN2mX5";

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce"
    }
  }
);