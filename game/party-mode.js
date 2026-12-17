// Keep the original high-detail model exports and editor independent of play mode.
export const playing=typeof location!=='undefined'&&(!location.hash||location.hash==='#party');
export const moonPractice=playing&&new URLSearchParams(location.search).get('level')==='2';
