#!/usr/bin/env node
// Prints the exact redirect URI to register in the Spotify Developer Dashboard
// for the local dev server. Spotify requires 127.0.0.1, not localhost.
const port = process.argv[2] ?? '5173'
console.log(`http://127.0.0.1:${port}/callback`)
