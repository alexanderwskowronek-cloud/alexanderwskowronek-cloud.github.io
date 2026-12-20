/* Stecknadeln auf der Weltkarte. lon/lat in Grad.
   lp: Beschriftung in der Nahansicht (r, l, t, b)
   art: zuhause | gemeinsam | sarah (Sarah allein, nach ihrer Weltkarte) | wunsch
   reise/idee: verknüpft einen Ort mit einer Reise oder Idee. */
window.ORTE = [
  {n:"Dinslaken", land:"DE", lon:6.735, lat:51.566, lp:"t", art:"zuhause"},
  {n:"Utrecht", land:"NL", lon:5.121, lat:52.091, lp:"r", art:"gemeinsam", reise:"holland"},
  {n:"Den Haag", land:"NL", lon:4.300, lat:52.071, lp:"b", art:"gemeinsam", reise:"holland"},
  {n:"Noordwijk", land:"NL", lon:4.430, lat:52.240, lp:"t", art:"gemeinsam", reise:"holland"},
  {n:"Leiden", land:"NL", lon:4.497, lat:52.160, lp:"r", art:"gemeinsam", reise:"leiden"},
  {n:"Katwijk", land:"NL", lon:4.400, lat:52.200, lp:"l", art:"gemeinsam", reise:"leiden"},
  {n:"Gent", land:"BE", lon:3.717, lat:51.054, lp:"r", art:"gemeinsam", reise:"flandern"},
  {n:"Brügge", land:"BE", lon:3.225, lat:51.209, lp:"l", art:"gemeinsam", reise:"flandern"},
  {n:"Knokke", land:"BE", lon:3.287, lat:51.350, lp:"t", art:"gemeinsam", reise:"flandern"},
  {n:"Duisburg", land:"DE", lon:6.762, lat:51.434, lp:"r", art:"gemeinsam", reise:"duisburg"},
  {n:"Köln", land:"DE", lon:6.960, lat:50.938, lp:"r", art:"wunsch", idee:"i-koeln"},
  {n:"Arnhem", land:"NL", lon:5.899, lat:51.985, lp:"r", art:"wunsch", idee:"i-arnhem"},
  {n:"Eindhoven", land:"NL", lon:5.470, lat:51.442, lp:"b", art:"wunsch", idee:"i-glow"}
  /* Sarahs eigene Orte folgen nach dem Foto ihrer Weltkarte, z. B.:
     {n:"…", land:"GR", lon:…, lat:…, art:"sarah"} */
];
