uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform vec3 uAccent;
uniform vec3 uFogColor;
uniform vec3 uSunDir;
uniform float uFogNear;
uniform float uFogFar;
uniform float uWorldRadius;
uniform vec4 uIslands[8];
uniform vec4 uZones[8];      // x, z, radius, active (0 - 1)
uniform vec4 uBoat;          // x, z, cos(heading), sin(heading)
uniform vec3 uRocks[ROCKS];  // x, z, radius

varying vec3 vWorld;
varying float vHeight;

#include "../partials/shore.glsl"

float hash(vec2 p)
{
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p)
{
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
    );
}

void main()
{
    vec2 p = vWorld.xz;

    // Flat, per-triangle normal: this is where the low-poly look comes from
    vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if(normal.y < 0.0)
    {
        normal = -normal;
    }

    float shore = shoreDistance(p);

    // Water colour: turquoise shallows fading to deep blue
    vec3 color = mix(uShallow, uMid, smoothstep(0.0, 5.5, shore));
    color = mix(color, uDeep, smoothstep(5.0, 24.0, shore));

    // Out at sea, large patches of slightly different blue drift by
    float offshore = smoothstep(5.0, 22.0, shore);
    float blotch = noise(p * 0.034 + vec2(uTime * 0.012, 0.0));
    color = mix(color, color * vec3(0.84, 0.95, 1.05), smoothstep(0.4, 0.85, blotch) * offshore * 0.7);
    color = mix(color, uMid, smoothstep(0.62, 0.95, 1.0 - blotch) * offshore * 0.3);

    // Rocks standing in the water get a ring of shallows too
    float rockShore = 1e5;
    for(int i = 0; i < ROCKS; i++)
    {
        rockShore = min(rockShore, length(p - uRocks[i].xy) - uRocks[i].z * 0.9);
    }
    color = mix(color, uShallow, (1.0 - smoothstep(0.0, 2.6, rockShore)) * 0.55);

    // Sunlight dancing on the sand where the water is shallow
    float shallows = (1.0 - smoothstep(1.5, 8.0, shore)) * step(0.0, shore);
    vec2 c = p * 0.85;
    float net = sin(c.x + sin(c.y * 1.3 + uTime * 0.7) * 1.4) * sin(c.y * 1.1 + sin(c.x * 0.9 - uTime * 0.6) * 1.4);
    color += smoothstep(0.14, 0.0, abs(net)) * shallows * 0.09;

    // Facet shading
    float facet = clamp((dot(normal, uSunDir) - uSunDir.y) * 4.0, -1.0, 1.0);
    color *= 1.0 + facet * 0.28;
    color += smoothstep(0.55, 1.0, facet) * 0.14;
    color += vHeight * 0.06;

    // Short dashes of foam riding the swell: stripes across the water, bent
    // by noise and cut into pieces
    vec2 q = p * 0.1 + vec2(uTime * 0.03, uTime * 0.011);
    float band = (q.y * 5.5 + q.x * 0.8 + noise(q * 1.6) * 2.6) / 6.2832;
    float dash = smoothstep(0.58, 0.8, noise(vec2(q.x * 2.6, floor(band) * 7.3) + 5.0));
    float width = 0.017 * dash; // tapering towards both ends
    float streak = (1.0 - smoothstep(width * 0.75, width, abs(fract(band) - 0.5))) * step(0.001, dash);
    streak *= smoothstep(9.0, 24.0, min(shore, rockShore * 3.0));
    color = mix(color, uFoam, streak * 0.6);

    // Shadow blob under the boat
    vec2 toBoat = p - uBoat.xy - vec2(0.55, -0.3);
    vec2 inBoat = vec2(
        dot(toBoat, vec2(uBoat.z, -uBoat.w)),
        dot(toBoat, vec2(uBoat.w, uBoat.z))
    );
    float hull = length(inBoat / vec2(3.3, 1.35));
    color *= 1.0 - 0.36 * (1.0 - smoothstep(0.7, 1.1, hull));

    // Foam: a solid lip at the shoreline plus thin lines rolling in
    float grain = noise(p * 0.55 + uTime * 0.08);
    float lip = 1.0 - smoothstep(0.25, 0.75, shore + (grain - 0.5) * 0.9 + sin(uTime * 0.9 + shore * 2.0) * 0.15);
    float lines = smoothstep(0.84, 0.9, fract(shore * 0.3 + uTime * 0.1 + grain * 0.4));
    lines *= (1.0 - smoothstep(2.0, 9.0, shore)) * step(0.0, shore) * step(0.35, grain);
    color = mix(color, uFoam, clamp(lip + lines * 0.7, 0.0, 1.0));

    // …and a smaller lip around the rocks
    float rockLip = 1.0 - smoothstep(0.2, 0.6, rockShore + (grain - 0.5) * 0.7 + sin(uTime * 1.1 + rockShore * 2.0) * 0.12);
    color = mix(color, uFoam, rockLip * step(-0.6, rockShore));

    // Mooring zones: dashed ring, solid and warm once the boat is inside
    for(int i = 0; i < 8; i++)
    {
        vec4 zone = uZones[i];

        if(zone.z <= 0.0)
        {
            continue;
        }

        vec2 v = p - zone.xy;
        float d = length(v);
        float ring = 1.0 - smoothstep(0.1, 0.22, abs(d - zone.z));
        float dash = step(0.5, fract(atan(v.y, v.x) / 6.2831 * 30.0 + uTime * 0.03));
        float amount = ring * mix(dash * 0.65, 1.0, zone.w);
        amount += zone.w * (1.0 - smoothstep(0.0, zone.z, d)) * 0.07;

        color = mix(color, mix(uFoam, uAccent, zone.w), amount);
    }

    // Distance haze, plus mist where the chart ends
    float fog = smoothstep(uFogNear, uFogFar, distance(cameraPosition, vWorld));
    fog = max(fog, smoothstep(uWorldRadius - 8.0, uWorldRadius + 30.0, length(p)));
    color = mix(color, uFogColor, fog);

    gl_FragColor = vec4(color, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
