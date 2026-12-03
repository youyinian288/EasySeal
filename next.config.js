/** @type {import('next').NextConfig} */
const nextConfig = {
  // 静态导出：构建产物输出到 out/
  output: "export",
  webpack: (config, { isServer }) => {
    // 处理PDF.js的服务器端渲染问题
    if (isServer) {
      config.externals = [...(config.externals || []), 'canvas'];
    }
    
    // 忽略PDF.js的canvas依赖
    config.resolve.fallback = {
      ...config.resolve.fallback,
      canvas: false,
    };

    return config;
  },
  // 禁用PDF.js的服务器端渲染
  serverExternalPackages: ['pdfjs-dist'],
};

module.exports = nextConfig;
