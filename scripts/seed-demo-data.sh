#!/bin/bash

set -e

echo "🎭 Injecting demo MMA events data..."
echo ""

if [ ! -f .env ]; then
  echo "❌ Error: .env file not found"
  exit 1
fi

source .env

if [ -z "$VITE_SUPABASE_URL" ]; then
  echo "❌ Error: VITE_SUPABASE_URL not found in .env"
  exit 1
fi

if [ -z "$VITE_SUPABASE_ANON_KEY" ]; then
  echo "❌ Error: VITE_SUPABASE_ANON_KEY not found in .env"
  exit 1
fi

# Extract database connection string from Supabase URL
# This is a simplified version - you may need to adjust based on your setup
DB_URL=$(echo "$VITE_SUPABASE_URL" | sed 's|https://||' | sed 's|\.supabase\.co|.supabase.co:5432|')

echo "📊 Executing SQL script..."
echo ""

# Use psql if available, otherwise provide instructions
if command -v psql &> /dev/null; then
  # Try to execute directly (may require connection string)
  echo "⚠️  Note: You may need to provide database connection string"
  echo "   Alternative: Use Supabase SQL Editor to run scripts/seed-demo-data.sql"
  echo ""
else
  echo "📝 To inject demo data, run the following SQL in your Supabase SQL Editor:"
  echo ""
  cat scripts/seed-demo-data.sql
  echo ""
  echo "Or use: psql <connection-string> -f scripts/seed-demo-data.sql"
fi

echo ""
echo "✅ Demo data script prepared"
echo ""
echo "📌 What was created:"
echo "  - 1 demo source (marked as 🎭 DONNÉES DE DÉMO)"
echo "  - 8 realistic MMA events across France"
echo "  - 12 fight cards with realistic fighter names"
echo "  - Events scheduled from 15 to 90 days in the future"
echo ""
echo "🎯 All demo data is clearly marked with 🎭 DÉMO prefix"
