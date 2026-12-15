export const hasGoogleMaps = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

let mapsPromise;
export function loadMaps(){
 if(window.google?.maps?.importLibrary)return Promise.resolve(window.google.maps);
 if(!mapsPromise)mapsPromise=new Promise((resolve,reject)=>{
  const key=import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if(!key){reject(new Error('Location search is unavailable. Please enter your location below.'));return;}
  const callback='__exoMapsReady';window[callback]=()=>{delete window[callback];resolve(window.google.maps)};
  const script=document.createElement('script');script.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&v=weekly&callback=${callback}`;script.async=true;
  script.onerror=()=>{mapsPromise=undefined;reject(new Error('Location search could not connect. Enter your location below or try again.'))};document.head.appendChild(script);
 });return mapsPromise;
}
