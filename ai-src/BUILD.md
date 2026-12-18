# Rebuilding the AI tutor

`ai.bundle.js` is built from `ai-src/ai.js` and the official Anthropic SDK.
You only need this if you change `ai-src/ai.js`.

```
cd ai-src
npm install
npm run build
```

Then delete `ai-src/node_modules`. Chrome will not load an extension folder that has files starting with "_" in it.
