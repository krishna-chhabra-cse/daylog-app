// Sync settings. Leave both empty to keep Daylog local-only.
// Find these in your Supabase project under Project Settings → API.
// Use the "anon" / "publishable" key only. It is meant to be public; never put the service_role / secret key here.
window.DAYLOG_CONFIG = {
  supabaseUrl: 'https://kurjdqvchzvlhqwmalme.supabase.co',
  supabaseAnonKey: 'sb_publishable_FRVTi_xRG5_X9lvOma3UUw_-buWAh_d',
  // Shown on the Privacy page so people can reach whoever runs this site. Empty hides the line.
  contactEmail: '',
  // Anonymous visit counts with Vercel Web Analytics (turn it on in the Vercel project too). The Privacy page says so when true.
  analytics: true,
};
