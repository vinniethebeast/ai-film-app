// Openbare Supabase-gegevens (de beveiliging zit in de database-regels). Bruikbaar in browser én server.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://nsdlzlvgfzydnujmljxz.supabase.co";
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5zZGx6bHZnZnp5ZG51am1sanh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3Mjc1MDMsImV4cCI6MjExMjMwMzUwM30.0QuBL1i2cEWc46The2JIHBiBumc7-reGdHOQWYJJWMo";
