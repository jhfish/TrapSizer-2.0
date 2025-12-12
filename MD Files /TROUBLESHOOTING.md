# Troubleshooting Guide

## Issues Fixed

### ✅ CSV Parsing Error (FIXED)
**Error**: `Invalid Opening Quote: a quote is found on field "Trap Name"`

**Solution**: Updated the CSV parser configuration to handle quotes more flexibly by adding:
- `relax_quotes: true` - Allows quotes in unexpected places
- `relax_column_count: true` - Handles inconsistent column counts
- `trim: true` - Removes whitespace

### ✅ Theme Color Warning (FIXED)
**Warning**: `Unsupported metadata themeColor is configured in metadata export`

**Solution**: Moved `themeColor` from `metadata` to `viewport` export in `app/layout.tsx` as required by Next.js 15.

## Testing the Fix

The application should now work correctly. Refresh your browser at http://localhost:3001 (or restart the dev server if needed).

### Expected Behavior:
1. Page loads without errors
2. Input panel on the left with all filters
3. Results table shows matching steam traps
4. Changing any input updates results in real-time

## Common Issues & Solutions

### Issue: Port 3000 in use
**Symptom**: Next.js uses port 3001 instead
**Solution**: This is normal - Next.js automatically finds an available port. Use the port shown in the terminal.

### Issue: npm warnings about deprecated packages
**Symptom**: Warnings about inflight, glob, eslint, etc.
**Solution**: These are warnings, not errors. The app will work fine. These are dependencies of dependencies and will be updated by maintainers.

### Issue: High severity vulnerability
**Symptom**: `1 high severity vulnerability` after npm install
**Solution**: Run `npm audit fix` to attempt auto-fix, or check with `npm audit` for details.

### Issue: Data not loading
**Symptom**: Empty results or "No traps match" message
**Solution**: 
1. Verify `public/SNAP5-binary-v1.8.csv` exists
2. Check browser console for errors
3. Check the Network tab in DevTools for API failures

### Issue: TypeScript errors in editor
**Symptom**: Red squiggly lines in VSCode
**Solution**: These will disappear once node_modules is installed. If they persist after `npm install`, restart your editor.

### Issue: Styling looks broken
**Symptom**: No colors, plain HTML appearance
**Solution**: 
1. Make sure Tailwind CSS compiled correctly
2. Check browser console for CSS loading errors
3. Try clearing browser cache (Cmd+Shift+R)

## Debugging Tips

### Enable Verbose Logging
Add console.logs in `app/api/steam-traps/route.ts`:
```typescript
console.log('Loaded traps:', binaryData.length);
console.log('Filter criteria:', { pressure, capacity, types, sizes });
console.log('Matching traps:', suitableTraps.length);
```

### Check API Responses
1. Open DevTools (F12)
2. Go to Network tab
3. Filter by "Fetch/XHR"
4. Look for `/api/steam-traps` requests
5. Check the response payload

### Verify Data Files
```bash
ls -la TrapSizer-2.0/public/
# Should show:
# - SNAP5-binary-v1.8.csv
# - snaptool-v1.8.xlsx
# - manifest.json
# - *.pdf files
```

### Check CSV File Format
```bash
head -n 5 TrapSizer-2.0/public/SNAP5-binary-v1.8.csv
# Should show header row and a few data rows
```

## Performance Issues

### Slow Initial Load
- Normal for first load while Next.js compiles
- Subsequent loads should be fast (<1s)

### Slow Filtering
- Each input change triggers API call
- For large datasets, consider debouncing inputs
- Could add client-side caching

## Browser Compatibility

### Tested Browsers:
- ✅ Chrome 120+
- ✅ Firefox 120+
- ✅ Safari 17+
- ✅ Edge 120+

### Known Issues:
- Internet Explorer: Not supported (Next.js requires modern browsers)
- Old Safari (<15): May have CSS grid issues

## Development vs Production

### Development Mode (npm run dev)
- Hot reload enabled
- Detailed error messages
- Source maps enabled
- Slower performance

### Production Mode (npm run build + npm start)
- Optimized bundles
- Minified code
- Better performance
- Less verbose errors

## Getting Help

If issues persist:

1. **Check the logs**: Look at terminal output and browser console
2. **Verify files**: Ensure all required files are in place
3. **Clean install**: 
   ```bash
   rm -rf node_modules package-lock.json .next
   npm install
   npm run dev
   ```
4. **Check Node version**: Requires Node.js 18+
   ```bash
   node --version  # Should be v18.x.x or higher
   ```

## Still Not Working?

Create a minimal test:

1. Check if Next.js works at all:
   ```bash
   curl http://localhost:3001
   # Should return HTML
   ```

2. Check if API works:
   ```bash
   curl -X POST http://localhost:3001/api/steam-traps \
     -H "Content-Type: application/json" \
     -d '{"pressure":30,"capacity":30,"maxPressure":25,"types":[],"sizes":[],"materials":[],"connectionTypes":[],"filters":[]}'
   # Should return JSON with results
   ```

3. Check file permissions:
   ```bash
   ls -la TrapSizer-2.0/public/SNAP5-binary-v1.8.csv
   # Should be readable
   ```

## Contact

If you continue to experience issues after trying these solutions, please provide:
- Node.js version (`node --version`)
- npm version (`npm --version`)
- Operating system
- Complete error message from terminal
- Browser console errors
- Steps to reproduce the issue
