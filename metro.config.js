// Configuración de Metro (el empaquetador de Expo).
// El SDK de Claude (@anthropic-ai/sdk) tiene importaciones circulares en su versión ESM (.mjs)
// que fallan con el "hot reload" de desarrollo ("Cannot access ... before initialization").
// Su versión CommonJS (.js) no tiene ese problema, así que forzamos esa solo para este paquete.

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const upstreamResolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@anthropic-ai/sdk' || moduleName.startsWith('@anthropic-ai/sdk/')) {
    return context.resolveRequest(
      { ...context, unstable_conditionNames: ['require', 'react-native', 'browser'] },
      moduleName,
      platform,
    );
  }
  return upstreamResolve
    ? upstreamResolve(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
