// Keep in sync with islandRadius() in World/layout.js and
// shoreDistance() in World/Waves.js.
// Each island is packed as vec4(x, z, radius, seed). radius <= 0 means "unused".

float islandRadius(vec4 isl, float a)
{
    return isl.z * (1.0
        + 0.10 * sin(3.0 * a + isl.w)
        + 0.06 * sin(5.0 * a + 1.7 * isl.w)
        + 0.03 * sin(9.0 * a + 2.3 * isl.w));
}

float shoreDistance(vec2 p)
{
    float d = 1e5;

    for(int i = 0; i < 8; i++)
    {
        vec4 isl = uIslands[i];

        if(isl.z <= 0.0)
        {
            continue;
        }

        vec2 v = p - isl.xy;
        float dc = length(v);

        // Far away: a cheap lower bound is plenty
        if(dc > isl.z * 1.25 + 25.0)
        {
            d = min(d, dc - isl.z * 1.19);
            continue;
        }

        d = min(d, dc - islandRadius(isl, atan(v.y, v.x)));
    }

    return d;
}
