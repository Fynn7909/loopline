import * as THREE from 'three';

/** Für alle Stoffe gemeinsam: Zeit in Sekunden und Ausgleich der Belichtung, damit die Farben auf jeder Strecke gleich kräftig sind. */
export const uZeit = { value: 0 }, uBel = { value: 1 };
const FEIN = /* glsl */ `
float hz( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float rausch( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( hz( i ), hz( i + vec3( 1, 0, 0 ) ), f.x ), mix( hz( i + vec3( 0, 1, 0 ) ), hz( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hz( i + vec3( 0, 0, 1 ) ), hz( i + vec3( 1, 0, 1 ) ), f.x ), mix( hz( i + vec3( 0, 1, 1 ) ), hz( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
vec3 bunt( float h ) { vec3 k = clamp( abs( fract( h + vec3( 0.0, 0.6667, 0.3333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ); return k * k * 0.95 + 0.03; }
float kante( float g, float x ) { float w = max( fwidth( x ), 1e-5 ) * 0.75; return smoothstep( g - w, g + w, x ); }
`;
const AUS = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
const stoff = (o: THREE.ShaderMaterialParameters): THREE.ShaderMaterial => new THREE.ShaderMaterial({ ...o, uniforms: { uZeit, uBel, ...o.uniforms } });
/** Farbe ist schon mit der Deckung malgenommen; Deckung 0 heißt: nur Licht dazugeben. */
const VORMAL: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };

/** Feste Körper: zwei Lichtstufen, farbiger Schatten, Kantenlicht, Glanzpunkt, Umrisslinie. `aWert`: je nach Art Farbe, Glut oder Farbton. */
export const comicStoff = (): THREE.ShaderMaterial => stoff({
  vertexShader: /* glsl */ `
    attribute vec3 aFarbe; attribute vec2 aArt; attribute vec4 aWert, aMass; uniform float uZeit; varying vec3 vF, vN, vP, vO; varying vec4 vW; varying float vA;
    void main() {
      vec3 p = position; vF = aFarbe; vA = aArt.x; vW = aWert; vO = position;
      if ( aArt.x > 5.5 && aArt.x < 6.5 ) { float l = -p.x, t = uZeit * 34.0 + aWert.w * 9.0; p.yz *= 1.0 + 0.16 * sin( t - l * 9.0 ) * l; p.yz += vec2( sin( t * 0.9 - l * 7.0 ), cos( t * 0.8 - l * 6.0 ) ) * l * l * 0.16; p.x *= 1.0 + 0.14 * sin( t * 0.7 ); }
      mat3 m = mat3( instanceMatrix ); vec3 k = vec3( dot( m[ 0 ], m[ 0 ] ), dot( m[ 1 ], m[ 1 ] ), dot( m[ 2 ], m[ 2 ] ) ); vN = normalize( m * ( normal / max( k, vec3( 1e-8 ) ) ) + vec3( 1e-6 ) );
      vec4 w = instanceMatrix * vec4( p, 1.0 );
      if ( aArt.y > 0.0 ) w.xyz += vN * aArt.y * clamp( length( cameraPosition - w.xyz ) * 0.0034, 0.028, 0.5 ) * min( 1.0, sqrt( k.x ) * 1.5 ) * max( 1.0, pow( k.x, 0.25 ) );
      vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uZeit, uBel; varying vec3 vF, vN, vP, vO; varying vec4 vW; varying float vA; ${FEIN}
    void main() {
      vec3 c, N = normalize( vN ), V = normalize( cameraPosition - vP ), L = vec3( 0.424, 0.806, 0.412 ); float glut = 0.0, nv = max( dot( N, V ), 0.0 );
      int a = int( vA + 0.5 );
      if ( a == 1 ) { gl_FragColor = vec4( vec3( 0.013, 0.005, 0.03 ) * uBel, 1.0 );
        ${AUS}
        return; }
      c = vF;
      if ( a == 2 ) glut = 1.15;
      else if ( a == 3 ) { // Lava: dunkle Kruste, darunter leuchtende Risse
        float r = abs( rausch( vO * 2.1 + 3.0 ) - 0.5 ) + abs( rausch( vO * 4.6 ) - 0.5 ) * 0.35, g = 1.0 - smoothstep( 0.05, 0.16, r - vW.x * 0.05 ), kern = 1.0 - smoothstep( 0.0, 0.07, r - vW.x * 0.04 );
        c = mix( vF, vec3( 1.0, 0.2, 0.01 ), g ); c = mix( c, vec3( 1.0, 0.72, 0.12 ), kern ); glut = g * ( 1.5 + 2.2 * kern ) * ( 0.85 + 0.15 * sin( uZeit * 9.0 + vO.x * 4.0 ) ); }
      else if ( a == 4 ) { // Meteor: heller Stein, heiße blaue Adern
        float r = abs( rausch( vO * 1.7 + 9.0 ) - 0.5 ) + abs( rausch( vO * 4.0 ) - 0.5 ) * 0.2, g = 1.0 - smoothstep( 0.03, 0.065, r - vW.x * 0.03 ); c = mix( vF, vF * 0.55, kante( 0.5, rausch( vO * 3.0 ) ) ); c = mix( c, vec3( 0.12, 0.85, 1.0 ), g ); glut = g * 2.2; }
      else if ( a == 5 ) { // Bonbon: gedrehte Streifen
        float w = atan( vO.z, vO.y ) / 6.2832, s = fract( w * 5.0 + vO.x * 0.55 ); c = mix( vec3( 1.0, 0.93, 0.9 ), vec3( 0.95, 0.02, 0.09 ), kante( 0.5, s ) ); c = mix( c, vec3( 1.0, 0.55, 0.05 ), kante( 0.2, s ) * ( 1.0 - kante( 0.3, s ) ) ); }
      else if ( a == 6 ) { // Flamme: Außenhaut in der Farbe der Instanz, zur Mitte heißer
        c = vW.rgb; if ( nv > 0.5 && vO.x > -0.74 ) c = mix( c, vec3( 1.0, 0.8, 0.3 ), 0.75 ); if ( nv > 0.76 && vO.x > -0.5 ) c = vec3( 1.0, 0.96, 0.75 ); glut = 2.1; }
      else if ( a == 7 ) { c = bunt( vW.x + ( vO.x + vO.z ) * 0.07 + vO.y * 0.2 ); glut = 0.55; }
      else if ( a == 8 ) { c = vW.rgb; glut = vW.w; }
      float l = dot( N, L ) * 0.5 + 0.5, s = smoothstep( 0.4, 0.5, l ) * 0.6 + smoothstep( 0.66, 0.76, l ) * 0.4;
      vec3 r = c * mix( vec3( 0.6, 0.5, 0.86 ), vec3( 1.25 ), s ); r += ( c * 0.5 + 0.35 ) * smoothstep( 0.55, 0.75, pow( 1.0 - nv, 1.6 ) ) * 0.55 * ( 0.4 + 0.6 * s );
      r += vec3( 0.9 ) * smoothstep( 0.972, 0.982, dot( N, normalize( L + V ) ) ) * ( a == 3 || a == 4 || a == 8 ? 0.15 : 0.8 );
      if ( glut > 0.0 ) r = mix( r, c * glut * 1.3, min( 1.0, glut ) );
      gl_FragColor = vec4( r * uBel, 1.0 );
      ${AUS}
    }`,
});

export const FLACH = { schatten: 0, warnung: 1, oel: 2, ring: 3, haftung: 4, kiste: 5, pfuetze: 6 } as const;
/** Alles Flache auf der Bahn. `aMass` = halbe Länge, halbe Breite, Krümmung quer und hoch. */
export const flachStoff = (): THREE.ShaderMaterial => stoff({
  ...VORMAL, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  vertexShader: /* glsl */ `
    attribute vec4 aWert, aMass; varying vec2 vP, vH; varying vec4 vW;
    void main() { vec3 p = position; p.xz *= aMass.xy; vP = p.xz; vH = aMass.xy; vW = aWert; p.z += 0.5 * aMass.z * p.x * p.x; p.y += 0.5 * aMass.w * p.x * p.x; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4( p, 1.0 ); }`,
  fragmentShader: /* glsl */ `
    uniform float uZeit, uBel; varying vec2 vP, vH; varying vec4 vW; ${FEIN}
    void main() {
      int a = int( vW.x + 0.5 ); vec2 q = vP / vH; float r = length( q ), w = atan( q.y, q.x ), A = 0.0; vec3 c = vec3( 0.0 );
      const vec3 DUNKEL = vec3( 0.013, 0.005, 0.03 );
      if ( a == 0 ) { A = ( 1.0 - smoothstep( 0.55, 1.0, r ) ) * vW.y; c = vec3( 0.03, 0.012, 0.07 ); }
      else if ( a == 1 ) { // y = Fortschritt der Warnung, w = Blinken
        vec2 d = vH - abs( vP ); float innen = min( d.x, d.y ), ecke = max( d.x, d.y );
        float g = mix( 0.22, 1.0, vW.y ), voll = 1.0 - kante( g, abs( vP.x ) / vH.x ), st = abs( fract( ( vP.x + abs( vP.y ) ) * 0.5 - uZeit * 0.9 ) - 0.5 ) * 2.0;
        vec3 gelb = vec3( 1.0, 0.54 + 0.1 * vW.w, 0.0 ) * ( 1.15 + vW.w * 0.8 ); float s = kante( 0.5, st );
        c = mix( DUNKEL, gelb, s ); A = mix( 0.5, 0.96, voll ); c = mix( mix( DUNKEL, gelb * 0.6, s * 0.75 ), c, voll );
        // Front der wachsenden Fläche
        float f = abs( abs( vP.x ) - g * vH.x ); c = mix( c, vec3( 1.6 ), ( 1.0 - kante( 0.13, f ) ) * ( 1.0 - step( 0.99, vW.y ) ) );
        // Schatten des fallenden Brockens
        float k = smoothstep( 0.55, 1.0, vW.y ) * 1.45; c = mix( c, DUNKEL, ( 1.0 - smoothstep( k * 0.86, k + 0.02, length( vP * vec2( 0.9, 1.0 ) ) ) ) * step( 0.03, k ) * 0.92 );
        float rand = innen < 0.2 ? 1.0 : 0.0, winkel = innen < 0.34 && ecke < 1.25 ? 1.0 : 0.0; c = mix( c, vec3( 1.7 ), max( rand, winkel ) ); A = max( A, max( rand, winkel ) );
        if ( innen < 0.075 || ( innen > 0.2 && innen < 0.27 && winkel < 0.5 ) ) { c = DUNKEL; A = 0.95; } }
      else if ( a == 2 ) { // Ölfleck: y = Größe beim Auslaufen, z = Form
        float e = ( 0.76 + 0.11 * sin( w * 3.0 + vW.z ) + 0.07 * sin( w * 5.0 - vW.z * 2.3 ) + 0.012 * sin( uZeit * 2.0 + w * 4.0 ) ) * vW.y, t = r / max( e, 0.001 );
        // Zwei abgesetzte Tropfen
        vec2 t1 = q - vec2( cos( vW.z ), sin( vW.z ) ) * 0.9; float tr = length( t1 * vH / vH.y ) / ( 0.14 * vW.y + 0.001 ); t = min( t, tr );
        if ( t > 1.12 ) discard; float n = rausch( vec3( vP * 0.9, uZeit * 0.25 + vW.z ) );
        c = vec3( 0.02, 0.011, 0.045 ); float band = smoothstep( 0.6, 0.72, t + n * 0.16 ); vec3 schiller = bunt( t * 1.5 + n * 0.7 + w * 0.16 + uZeit * 0.08 ); c = mix( c, schiller * 1.25, band );
        c = mix( c, schiller * 0.3, ( 1.0 - band ) * kante( 0.58, n ) );
        vec2 g = q * vec2( 1.0, 1.0 ) - vec2( -0.2, -0.22 ) * vW.y; c = mix( c, vec3( 1.5 ), 1.0 - kante( 0.1 * vW.y, length( g * vec2( 0.55, 1.0 ) ) ) );
        float rd = kante( 0.97, t ); c = mix( c, vec3( 1.3 ), rd ); c = mix( c, DUNKEL, kante( 1.05, t ) ); A = 1.0 - kante( 1.11, t ); }
      else if ( a == 3 ) { // Stoßwelle: y = Zeit 0…1, zw = Farbton
        float e = 1.0 - pow( 1.0 - vW.y, 2.6 ), b = mix( 0.2, 0.03, vW.y ), d = e * 0.97 - r, zack = 0.025 * sin( w * 18.0 ); d += zack; float i = kante( 0.0, d ) * ( 1.0 - kante( b, d ) );
        vec3 f = mix( vec3( 1.0, 0.62, 0.05 ), vec3( 0.1, 0.75, 1.0 ), vW.z ); c = mix( f * 1.3, vec3( 1.7 ), 1.0 - kante( b * 0.3, d ) ); A = i; float o = kante( -0.018, d ) * ( 1.0 - kante( 0.0, d ) ); c = mix( c, DUNKEL, o ); A = max( A, o );
        float spur = kante( 0.0, d - b ) * ( 1.0 - vW.y ) * step( 0.5, fract( w * 14.0 / 6.2832 ) ) * smoothstep( 0.25, 0.8, r ) * 0.6; c = mix( c, f * 1.5, step( A, 0.001 ) ); A = max( A, spur ); A *= 1.0 - smoothstep( 0.7, 1.0, vW.y ); }
      else if ( a == 4 ) { // Superhaftung: Zahnspuren unter den Rädern
        float b = abs( abs( vP.y ) - 0.8 ), m = 1.0 - kante( 0.34, b ), s = abs( fract( vP.x * 0.9 + vW.z - b * 0.9 ) - 0.5 ) * 2.0; c = mix( vec3( 0.0, 0.16, 0.04 ), vec3( 0.2, 1.0, 0.16 ) * 1.6, kante( 0.45, s ) ); c = mix( c, vec3( 1.5, 1.7, 1.3 ), kante( 0.27, b ) );
        A = m * vW.y * smoothstep( 1.0, 0.72, q.x ) * smoothstep( -1.0, -0.2, q.x ); }
      else if ( a == 5 ) { // Schein unter der Kiste
        A = ( 1.0 - smoothstep( 0.2, 0.62, r ) ) * 0.6; c = vec3( 0.03, 0.012, 0.07 ); float p = 0.74 + 0.07 * sin( uZeit * 4.0 + vW.z ), d = abs( r - p ); if ( d < 0.13 ) { A = 1.0 - kante( 0.12, d ); c = d < 0.075 ? bunt( vW.w ) * 0.8 + 0.7 : DUNKEL; } A *= vW.y; }
      else { // Pfütze oder Krater nach dem Aufschlag: y = Größe, z = Sorte, w = Form
        float e = ( 0.86 + 0.08 * sin( w * 5.0 + vW.w ) + 0.06 * sin( w * 9.0 - vW.w * 1.7 ) ) * min( vW.y, 1.0 ), t = r / max( e, 0.001 ); A = 1.0 - kante( 1.0, t ); float n = rausch( vec3( vP * 1.5, uZeit * 0.5 ) );
        if ( vW.z < 0.5 ) { c = mix( vec3( 1.0, 0.16, 0.42 ), vec3( 1.0, 0.45, 0.62 ), kante( 0.55, n ) ) * 1.25; c = mix( c, vec3( 1.5, 1.2, 1.3 ), kante( 0.84, t ) * ( 1.0 - kante( 0.92, t ) ) ); }
        else if ( vW.z < 1.5 ) { c = mix( vec3( 1.0, 0.16, 0.0 ), vec3( 1.0, 0.6, 0.06 ), kante( 0.5, n + 0.15 * sin( uZeit * 5.0 ) ) ) * 2.0; c = mix( c, vec3( 0.06, 0.012, 0.02 ), kante( 0.8 - n * 0.14, t ) ); }
        else { c = mix( vec3( 0.09, 0.05, 0.28 ), vec3( 0.05, 0.02, 0.16 ), kante( 0.5, n ) ); float d = abs( t - 0.78 ); c = mix( c, vec3( 0.12, 0.85, 1.0 ) * 1.9, 1.0 - kante( 0.07, d ) ); float s = abs( fract( w * 7.0 / 6.2832 + n * 0.3 ) - 0.5 ); c = mix( c, vec3( 0.12, 0.85, 1.0 ) * 1.6, ( 1.0 - kante( 0.05, s ) ) * step( 0.45, t ) ); }
        c = mix( c, DUNKEL, kante( 0.95, t ) ); }
      if ( A < 0.004 ) discard; gl_FragColor = vec4( c * uBel, A );
      ${AUS}
      gl_FragColor.rgb *= gl_FragColor.a;
    }`,
});

/** Warnsäule über der Trefferfläche: Pfeile laufen nach unten. `aWert`: Deckung, Blinken. Höhe steckt in der Matrix. */
export const saeulenStoff = (): THREE.ShaderMaterial => stoff({
  ...VORMAL, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `attribute vec4 aWert, aMass; varying vec3 vP, vL; varying vec4 vW; varying float vH; void main() { vL = vec3( position.x * aMass.x, position.y * aMass.z, position.z * aMass.y ); vH = position.y; vW = aWert; vec4 w = instanceMatrix * vec4( vL, 1.0 ); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    uniform float uZeit, uBel; varying vec3 vP, vL; varying vec4 vW; varying float vH; ${FEIN}
    void main() {
      float q = abs( vL.x ) > 3.59 ? vL.z : vL.x * 0.42, s = abs( fract( vL.y * 0.36 + uZeit * 1.5 - abs( q ) * 0.3 ) - 0.5 ) * 2.0, m = kante( 0.45, s );
      vec3 c = mix( vec3( 0.05, 0.01, 0.07 ), vec3( 1.0, 0.52 + 0.1 * vW.y, 0.0 ) * ( 1.05 + vW.y * 0.8 ), m );
      float a = mix( 0.76, 0.92, m ) * pow( 1.0 - vH, 0.55 ) * vW.x;
      float ecke = min( 3.6 - abs( vL.x ), 1.46 - abs( vL.z ) ) < 0.01 ? max( abs( vL.x ) / 3.6 * step( 1.45, abs( vL.z ) ), abs( vL.z ) / 1.46 * step( 3.59, abs( vL.x ) ) * 0.96 ) : 0.0; c = mix( c, vec3( 1.6 ), kante( 0.93, ecke ) ); a *= mix( 0.12, 1.0, smoothstep( 5.0, 22.0, distance( cameraPosition, vP ) ) );
      float fuss = 1.0 - kante( 0.22, vL.y ); c = mix( c, vec3( 1.8 ), fuss ); a = max( a, fuss * vW.x * 0.9 );
      gl_FragColor = vec4( c * uBel, a );
      ${AUS}
      gl_FragColor.rgb *= gl_FragColor.a;
    }`,
});

export const BLASE = { schild: 0, geist: 1, stoss: 2 } as const;
/** Hüllen ums Auto: Schildblase, Geisterlaken, Stoßkuppel. `aWert`: Sorte, Zeit, Stärke. */
export const blasenStoff = (): THREE.ShaderMaterial => stoff({
  ...VORMAL, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec4 aWert; varying vec3 vN, vP, vO; varying vec4 vW; uniform float uZeit;
    void main() {
      vec3 p = position, n = normal; vW = aWert; vO = position;
      if ( aWert.x < 0.5 ) { float k = sin( p.x * 5.0 + uZeit * 5.0 ) * sin( p.y * 4.0 + uZeit * 4.0 ) * 0.018; p += n * k; }
      else if ( aWert.x < 1.5 ) { float u = smoothstep( 0.1, -1.0, p.y ), w = atan( p.z, p.x ); p.xz *= 1.0 + u * ( 0.5 + 0.1 * sin( w * 9.0 + uZeit * 6.0 ) ); p.y = max( p.y, -0.5 + 0.1 * sin( w * 9.0 + uZeit * 6.0 ) ); p.x -= u * u * 0.25; }
      mat3 m = mat3( instanceMatrix ); vec3 k = vec3( dot( m[ 0 ], m[ 0 ] ), dot( m[ 1 ], m[ 1 ] ), dot( m[ 2 ], m[ 2 ] ) ); vN = normalize( m * ( n / max( k, vec3( 1e-8 ) ) ) + vec3( 1e-6 ) );
      vec4 w = instanceMatrix * vec4( p, 1.0 ); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uZeit, uBel; varying vec3 vN, vP, vO; varying vec4 vW; ${FEIN}
    void main() {
      vec3 V = normalize( cameraPosition - vP ), N = normalize( vN ); float nv = abs( dot( N, V ) ), f = 1.0 - nv, a = 0.0; vec3 c = vec3( 0.0 );
      if ( ! gl_FrontFacing ) discard; // Wer drinsteckt, sieht nichts davon.
      if ( vW.x < 0.5 ) {
        float rand = smoothstep( 0.52, 0.8, f ), hart = kante( 0.74, f ); c = mix( vec3( 0.05, 0.55, 1.3 ), vec3( 0.75, 1.5, 1.9 ), hart ); a = 0.07 + rand * 0.55 + hart * 0.3;
        float aussen = kante( 0.93, f ); c = mix( c, vec3( 0.0, 0.07, 0.36 ), aussen ); a = max( a, aussen * 0.95 );
        // Seifenblasen-Glanz: zwei feste Lichtbögen und ein wanderndes Band
        vec3 L = normalize( vec3( 0.35, 0.95, 0.4 ) + V * 0.25 ); float g = dot( N, L ); g = kante( 0.988, g ) * 0.7; a = max( a, g ); c = mix( c, vec3( 2.0 ), g );
        float b = abs( fract( vO.y * 0.5 + vO.x * 0.3 - uZeit * 0.45 ) - 0.5 ); float bd = 1.0 - kante( 0.05, b ); a = max( a, bd * 0.34 ); c = mix( c, vec3( 0.7, 1.5, 1.8 ), bd * 0.8 );
        a *= vW.z; }
      else if ( vW.x < 1.5 ) {
        float n = rausch( vec3( vO.xz * 2.0, vO.y * 2.5 + uZeit * 1.4 ) ), l = dot( N, vec3( 0.42, 0.8, 0.41 ) ) * 0.5 + 0.5; c = mix( vec3( 0.42, 0.45, 1.0 ), vec3( 1.05, 1.15, 1.35 ), smoothstep( 0.35, 0.6, l ) ); a = 0.4 + 0.14 * kante( 0.55, n ) + smoothstep( 0.4, 0.85, f ) * 0.35;
        float aus = kante( 0.9, f ); c = mix( c, vec3( 0.12, 0.08, 0.5 ), aus ); a = max( a, aus * 0.9 );
        // Augen und Mund vorn und hinten
        vec2 q = vec2( abs( vO.z ), vO.y ) ; float au = length( ( q - vec2( 0.3, 0.42 ) ) * vec2( 1.0, 0.72 ) ), mu = length( ( q - vec2( 0.0, 0.1 ) ) * vec2( 0.8, 1.0 ) ), g = min( au - 0.15, mu - 0.11 ); if ( abs( vO.x ) > 0.4 ) { float e = 1.0 - kante( 0.0, g ); c = mix( c, vec3( 0.03, 0.01, 0.12 ), e ); a = max( a, e * 0.94 ); float gl = 1.0 - kante( 0.045, length( q - vec2( 0.34, 0.49 ) ) ); c = mix( c, vec3( 1.8 ), gl ); }
        a *= vW.z * smoothstep( -0.62, -0.3, vO.y + 0.2 * kante( 0.5, n ) ); }
      else { float k = smoothstep( 0.0, 0.25, vO.y ); c = mix( vec3( 1.0, 0.55, 0.05 ), vec3( 2.0, 1.8, 1.2 ), smoothstep( 0.5, 0.9, f ) ) * 1.3; float s = step( 0.5, fract( vO.y * 5.0 - vW.y * 2.0 ) ); a = ( smoothstep( 0.45, 0.95, f ) * 0.75 + s * 0.12 ) * ( 1.0 - vW.y ) * ( 1.0 - vW.y ) * mix( 1.0, 0.6, k ) * step( 0.0, vO.y ); }
      if ( a < 0.004 ) discard; gl_FragColor = vec4( c * uBel, min( a, 1.0 ) );
      ${AUS}
      gl_FragColor.rgb *= gl_FragColor.a;
    }`,
});

/** Bänder: Raketenschweif, Brockenschweif, Magnetstrahl. `aU`: entlang 0…1, quer ±1, Sorte, Länge in Einheiten. */
export const bandStoff = (): THREE.ShaderMaterial => stoff({
  ...VORMAL, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `attribute vec4 aU; varying vec4 vU; varying float vZ; void main() { vU = aU; vec4 m = viewMatrix * vec4( position, 1.0 ); vZ = -m.z; gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `
    uniform float uZeit, uBel; varying vec4 vU; varying float vZ; ${FEIN}
    void main() {
      float u = vU.x, v = vU.y, a, d = abs( v ); vec3 c; int s = int( vU.z + 0.5 );
      if ( s == 3 ) { // Magnet: zwei umeinander laufende Wellen, Pulse ziehen zum Ziel hin
        float x = u * vU.w, w1 = sin( x * 1.5 - uZeit * 22.0 ) * 0.6, e = smoothstep( 0.0, 0.06, u ) * smoothstep( 1.0, 0.94, u ), d1 = abs( v - w1 * e ), d2 = abs( v + w1 * e ), m = min( d1, d2 ), k = 0.14 + 0.1 * step( 0.72, fract( x * 0.11 + uZeit * 2.6 ) );
        c = d1 < d2 ? vec3( 1.0, 0.04, 0.22 ) : vec3( 0.06, 0.3, 1.0 ); c = mix( c * 2.0, vec3( 2.2 ), 1.0 - kante( k * 0.45, m ) ); c = mix( c, vec3( 0.02, 0.005, 0.05 ), kante( k, m ) ); a = 1.0 - kante( k + 0.07, m ); a = max( a, 0.14 * ( 1.0 - d ) ); }
      else {
        float n = rausch( vec3( u * 7.0 + uZeit * 11.0, v * 1.8, float( s ) * 7.0 + uZeit * 2.0 ) ), r = ( 1.0 - u ) * ( 0.72 + 0.5 * n * smoothstep( 0.0, 0.3, u ) ), t = d / max( r, 0.001 ) + u * 0.5 + ( n - 0.5 ) * 0.35;
        vec3 i = vec3( 2.2, 1.9, 1.1 ), m = vec3( 1.9, 0.85, 0.08 ), o = vec3( 1.5, 0.16, 0.02 ); if ( s == 2 ) { i = vec3( 1.9, 2.2, 2.4 ); m = vec3( 0.2, 1.3, 2.1 ); o = vec3( 0.3, 0.18, 1.5 ); } if ( s == 4 ) { i = vec3( 2.0 ); m = vec3( 1.9, 0.75, 1.2 ); o = vec3( 1.6, 0.12, 0.6 ); }
        c = t < 0.45 ? i : t < 0.85 ? m : o; a = 1.0 - kante( 1.0, d / max( r, 0.001 ) ); a *= smoothstep( 1.0, 0.75, u ); }
      a *= smoothstep( 1.0, 3.5, vZ ); if ( a < 0.004 ) discard; gl_FragColor = vec4( c * uBel, a );
      ${AUS}
      gl_FragColor.rgb *= gl_FragColor.a;
    }`,
});

/**
 * `fest`: Wölkchen, Sterne und Tropfen schreiben Tiefe. Dadurch liegen sie ohne Sortieren richtig voreinander, und Nischenschatten und
 * Bewegungsunschärfe des fertigen Bilds scheinen nicht durch. `grob`: ohne Mehrfachabtastung, harte Kante. Sonst Glut und Striche.
 */
export const teilchenStoff = (fest: boolean, grob: boolean): THREE.ShaderMaterial => stoff({
  ...(fest ? { alphaToCoverage: !grob } : VORMAL), defines: { ...(fest ? { FEST: 1 } : {}), ...(grob ? { GROB: 1 } : {}) },
  vertexShader: /* glsl */ `
    attribute vec4 aP, aV, aF; varying vec2 vQ; varying vec4 vF; varying float vT, vA, vK; uniform float uZeit;
    void main() {
      vec4 m = viewMatrix * vec4( aP.xyz, 1.0 ); int s = int( aF.w ); vT = aV.w; vK = fract( aF.w ); vF = vec4( aF.rgb, float( s ) ); vec2 q = position.xy * 2.0; vA = smoothstep( 1.2, 3.6, -m.z );
      #ifdef FEST
        q *= smoothstep( 2.5, 7.0, -m.z );
      #endif
      if ( s == 2 ) { vec3 w = ( viewMatrix * vec4( aV.xyz, 0.0 ) ).xyz; float l = length( w ); w /= max( l, 1e-4 ); vec2 r = w.xy / max( length( w.xy ), 1e-4 ); float b = max( aP.w * 0.06, -m.z * 0.0011 ); m.xyz += w * q.x * aP.w; m.xy += vec2( -r.y, r.x ) * q.y * b; vA *= step( m.z, -0.6 ); }
      else { float d = vK * 6.2832 + ( s == 1 ? vT * 3.0 : vT * 0.6 ), c = cos( d ), n = sin( d ); if ( s == 0 ) { c = 1.0; n = 0.0; } m.xy += mat2( c, n, -n, c ) * q * aP.w; }
      vQ = position.xy * 2.0; gl_Position = projectionMatrix * m;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uZeit, uBel; varying vec2 vQ; varying vec4 vF; varying float vT, vA, vK; ${FEIN}
    void main() {
      int s = int( vF.w + 0.5 ); vec3 c = vF.rgb; float a, l = length( vQ ), al = 1.0;
      if ( s == 0 ) { // Comic-Wölkchen: Buckelrand, zwei Töne, löst sich als Sichel auf
        float w = atan( vQ.y, vQ.x ) + vK * 6.28, R = 0.84 + 0.1 * abs( sin( w * 2.5 ) ) + 0.04 * sin( w * 3.0 + vK * 9.0 ); float loch = length( vQ - vec2( 0.35, 0.5 ) * ( 1.0 - vT * 0.6 ) ) - ( vT - 0.45 ) * 2.4; a = ( 1.0 - kante( R, l ) ) * kante( 0.0, loch );
        float hell = kante( 0.0, vQ.y * 0.8 + vQ.x * 0.35 + 0.18 + 0.12 * sin( w * 5.0 ) ); c = mix( c * vec3( 0.62, 0.52, 0.8 ), c * 1.25, hell ); c = mix( c, c * 0.22, kante( R - 0.1, l ) ); }
      else if ( s == 1 ) { float d = sqrt( abs( vQ.x ) ) + sqrt( abs( vQ.y ) ); a = 1.0 - kante( 0.98, d ); c = mix( vec3( 2.4 ), c * 1.8, kante( 0.55, d ) ); c = mix( c, c * 0.12, kante( 0.86, d ) ); }
      else if ( s == 2 ) { a = ( 1.0 - kante( 1.0, abs( vQ.y ) + vQ.x * vQ.x * 0.6 ) ) * smoothstep( 0.0, 0.2, vT ) * ( 1.0 - vT ) * 0.8; c *= 1.6; }
      else if ( s == 3 ) { a = exp( -l * l * 5.0 ) * ( 1.0 - l ) * ( 1.0 - vT ); a = max( a, 0.0 ); c = c * 3.0 + vec3( 2.0 ) * smoothstep( 0.4, 0.0, l ); al = 0.35; }
      else { a = 1.0 - kante( 0.82, l ); c = mix( c, vec3( 1.6 ), 1.0 - kante( 0.2, length( vQ - vec2( -0.25, 0.3 ) ) ) ); c = mix( c, vec3( 0.013, 0.005, 0.03 ), kante( 0.66, l ) ); }
      #ifdef FEST
        #ifdef GROB
          if ( a < 0.5 ) discard;
        #endif
        if ( a < 0.02 ) discard; gl_FragColor = vec4( c * uBel, a );
        ${AUS}
      #else
        a *= vA; if ( a < 0.004 ) discard; gl_FragColor = vec4( c * uBel, a );
        ${AUS}
        gl_FragColor.rgb *= gl_FragColor.a; gl_FragColor.a *= al;
      #endif
    }`,
});
