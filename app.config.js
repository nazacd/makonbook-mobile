// The app's config is app.json. This file only adds what can't be in a public
// repository: the path of the Firebase file Android push needs
// (google-services.json). On EAS it is the file variable GOOGLE_SERVICES_JSON
// (store/release.md); without it the build is as it always was, with no push
// on Android.
module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  if (!googleServicesFile) return config;
  return { ...config, android: { ...config.android, googleServicesFile } };
};
