uniform float uTime;
uniform float uCell;
uniform vec4 uWaves[3];      // dir.x, dir.z, wave number, amplitude
uniform float uWaveOmega[3];
uniform vec4 uIslands[8];

varying vec3 vWorld;
varying float vHeight;

#include "../partials/shore.glsl"

float hash(vec2 p)
{
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main()
{
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec2 p = world.xz;

    // Same swell as World/Waves.js, so floating things sit on the surface
    float attenuation = 0.2 + 0.8 * smoothstep(0.0, 16.0, shoreDistance(p));
    float height = 0.0;

    for(int i = 0; i < 3; i++)
    {
        height += uWaves[i].w * sin(uWaves[i].z * dot(uWaves[i].xy, p) + uWaveOmega[i] * uTime);
    }

    height *= attenuation;

    // A little per-vertex chop, purely visual: it is what makes the facets shimmer
    float seed = hash(floor(p / uCell + 0.5));
    height += sin(uTime * (0.9 + seed) + seed * 6.2831) * 0.055 * attenuation;

    world.y = height;

    vWorld = world.xyz;
    vHeight = height;

    gl_Position = projectionMatrix * viewMatrix * world;
}
