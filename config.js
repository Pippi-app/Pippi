// Configurazione di Pippi.
// Incolla qui i due valori del tuo progetto Supabase (Supabase → Project Settings → API / API Keys):
//  - SUPABASE_URL: l'indirizzo del progetto, tipo https://abcdefgh.supabase.co
//  - SUPABASE_ANON_KEY: la chiave pubblica ("anon" o "publishable").
// Questa chiave è fatta per stare nel browser: i vostri dati sono protetti dalle regole
// del database (solo le vostre due email possono leggere e scrivere), non dalla chiave.
// NON mettere mai qui la chiave "service_role" / "secret".
window.PIPPI_CONFIG = {
  SUPABASE_URL: 'https://gqqvqttmccojtiqdsgxa.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_k2Vjncrl4PgpfAOtzg62sg_lqsImLWu',
  // chiave pubblica delle notifiche (quella privata sta solo nel database)
  VAPID_PUBLIC: 'BHWY8HudNFCCPJ9nGVIk_sSFnkTEvxd0KEs6E7tHH4RWj0Bacx0wLlUWe4rclB5qmHZW4g7Z5a94sLW0pSL-Jg0'
};
