/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
  },
  async redirects() {
    return [
      {
        source: '/product/mte-sk8-hi-khutro-vn04',
        destination: '/product/vans-sk8-hi-mte-gore-tex-vn04',
        permanent: true,
      },
      {
        source: '/product/nn31-nn36-khutro',
        destination: '/product/nn32-nn38-khutro',
        permanent: true,
      },
      {
        source: '/product/nn32-nn36-khutro',
        destination: '/product/nn32-nn38-khutro',
        permanent: true,
      },
      {
        source: '/product/nn35-khutro-36-nn37',
        destination: '/product/nn32-nn38-khutro',
        permanent: true,
      },
      {
        source: '/product/nn36-khutro-36-nn38',
        destination: '/product/nn32-nn38-khutro',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
