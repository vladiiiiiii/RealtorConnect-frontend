module.exports = {
    webpack: (config) => {
      config.resolve.fallback = {
        zlib: require.resolve('browserify-zlib'),
        stream: require.resolve('stream-browserify'),
        path: require.resolve('path-browserify'),
        crypto: require.resolve('crypto-browserify'),
        querystring: require.resolve('querystring-es3'),
        url: require.resolve('url/'),
        buffer: require.resolve('buffer/'),
        util: require.resolve('util/'),
        fs: false, // fs недоступен в браузере
        net: false, // net недоступен в браузере
        http: false, // http недоступен в браузере
      };
      return config;
    },
  };