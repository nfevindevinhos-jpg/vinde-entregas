// =====================================================================
// CONFIGURAÇÃO — preencha com os dados do SEU projeto Supabase
// Supabase > Project Settings > API
//   SUPABASE_URL  = "Project URL"
//   SUPABASE_KEY  = "anon public" (é pública mesmo, a segurança está nas regras do banco)
// =====================================================================
window.VINDE_CONFIG = {
  SUPABASE_URL: "https://yypxhizmqxfdlbdhvtwq.supabase.co",
  SUPABASE_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl5cHhoaXptcXhmZGxiZGh2dHdxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDExOTUsImV4cCI6MjExMTYxNzE5NX0.oepvKbO6WKIDPayJQkC-eS3JXeg-rWdl2rTLNdfBf2s",

  // Domínio interno usado só para transformar "douglas" em login. Não precisa existir.
  DOMINIO_LOGIN: "entregas.vinde.app",

  // Regiões que aparecem no cadastro das casas
  REGIOES: ["Trancoso", "Arraial d'Ajuda", "Caraíva", "Espelho", "Itapororoca", "Porto Seguro", "Santo André", "Outra"],

  // Centro inicial do mapa (entre Arraial e Trancoso)
  CENTRO_MAPA: [-16.545, -39.085],
  ZOOM_MAPA: 12
};
