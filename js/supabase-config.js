/* =========================================================
   CONFIGURAÇÃO DO SUPABASE
   Cole aqui os dois valores do seu projeto Supabase:
   Supabase > Project Settings > API (ou "Data API" / "API Keys").
   - SUPABASE_URL: "Project URL", algo como https://abcdefgh.supabase.co
   - SUPABASE_CHAVE: a chave "anon public" (ou "publishable").
   Essa chave pode ficar no site: quem protege os dados são as
   regras de segurança (RLS) do arquivo supabase/banco.sql.
   NUNCA cole aqui a chave "service_role" ou "secret".

   Projeto ligado: prumo (Supabase). Para voltar ao modo demonstração
   (tudo liberado, sem login), troque os valores por 'COLE'.
   ========================================================= */
window.APMA = window.APMA || {};
window.APMA.SUPABASE = {
  URL: 'https://phmbldsyqwsnqaipmxme.supabase.co',
  CHAVE: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBobWJsZHN5cXdzbnFhaXBteG1lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUzNjY5NDcsImV4cCI6MjExMDk0Mjk0N30.5nhUq63bRWW_zjpQ__QrneTaban5kO9kkNLl0mwpTdM'
};
