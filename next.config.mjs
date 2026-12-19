/** @type {import('next').NextConfig} */
const nextConfig = {
  // PGlite e postgres girano solo lato server.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  // Le vecchie voci del menu (dicembre 2026) portano alle nuove.
  async redirects() {
    return [
      { source: "/da-fare", destination: "/jarvis", permanent: false },
      { source: "/qr", destination: "/test", permanent: false },
      { source: "/campioni", destination: "/test", permanent: false },
      { source: "/squadra", destination: "/impostazioni#squadra", permanent: false },
      // Il sito si apre sulla pagina Acquista (19 dic 2026, fede): i vecchi indirizzi portano lì.
      { source: "/acquista", destination: "/", permanent: false },
      { source: "/en/buy", destination: "/en", permanent: false },
    ];
  },
};

export default nextConfig;
