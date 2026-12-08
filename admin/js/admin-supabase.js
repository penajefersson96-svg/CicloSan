// ========================================
// Cliente de Supabase SOLO para el panel de administración
// ========================================
// Usa su propia clave de almacenamiento ("ciclosan-admin-auth"): la sesión del admin queda
// totalmente separada de la de los participantes. Entrar al panel no abre la app de
// participantes (ni al revés), y el enlace de recuperación del admin solo abre sesión aquí.

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../js/config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storageKey: 'ciclosan-admin-auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});