import * as THREE from 'three';

/**
 * Filmische Farben: AgX-Kurve mit eigener Gradierung. Das normale AgX wirkt bei Spielzeugfarben zu blass, deshalb werden
 * Sättigung und Kontrast vor der Rückwandlung angehoben (ASC-CDL), und kräftige Farben behalten in den Lichtern ihren Ton.
 */
export const GLSL_FILM = /* glsl */ `
vec3 llFilm( vec3 c, float satt, float kontrast, vec3 schatten, vec3 lichter ) {
  const mat3 HIN = mat3( 0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956 );
  const mat3 ZUR = mat3( 1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187 );
  const mat3 EIN = mat3( 0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859 );
  const mat3 AUS = mat3( 1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405 );
  c = EIN * ( HIN * max( c, vec3( 0.0 ) ) );
  c = clamp( ( log2( max( c, vec3( 1e-10 ) ) ) + 12.47393 ) / 16.5, 0.0, 1.0 );
  vec3 a = c * c, b = a * a;
  c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + 0.4298 * a + 0.1191 * c - 0.00232;
  c = max( c, vec3( 0.0 ) );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c *= mix( schatten, lichter, smoothstep( 0.1, 0.85, l ) );
  c = pow( c, vec3( 1.22 * kontrast ) ) * ( 1.0 + 0.05 * kontrast );
  l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  // Lichter blassen in AgX stark aus; dort etwas kräftiger, damit Lack in der Sonne seine Farbe behält.
  c = max( vec3( 0.0 ), l + ( c - l ) * ( 1.3 + 0.22 * smoothstep( 0.25, 0.6, l ) ) * satt );
  c = AUS * c;
  return clamp( ZUR * pow( max( c, vec3( 0.0 ) ), vec3( 2.2 ) ), 0.0, 1.0 );
}
`;

/** Dieselbe Kurve für die Stufe „niedrig“, dort rechnet sie jedes Material selbst. */
export function filmEinbauen(): void {
  const C = THREE.ShaderChunk as Record<string, string>, alt = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  if (!C.tonemapping_pars_fragment.includes(alt)) return;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(alt, `${GLSL_FILM}\nvec3 CustomToneMapping( vec3 color ) { return llFilm( color * toneMappingExposure, 1.03, 1.06, vec3( 0.97, 0.995, 1.05 ), vec3( 1.01, 1.0, 0.985 ) ); }`);
}
