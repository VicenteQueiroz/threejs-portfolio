import * as THREE from 'three'
import GUI from 'lil-gui'

import Sizes from './Utils/Sizes.js'
import Stats from './Utils/Stats.js'

import Resources from './Resources.js'
import Renderer from './Renderer.js'
import Camera from './Camera.js'
import Interface from './UI/Interface.js'
import World from './World/World.js'

import assets from './assets.js'

export default class Experience
{
    static instance

    constructor(_options = {})
    {
        if(Experience.instance)
        {
            return Experience.instance
        }
        Experience.instance = this

        // Options
        this.targetElement = _options.targetElement

        if(!this.targetElement)
        {
            console.warn('Missing \'targetElement\' property')
            return
        }

        this.sizes = new Sizes()
        this.setConfig()
        this.setDebug()
        this.setStats()
        this.setScene()
        this.setCamera()
        this.setRenderer()
        this.setResources()
        this.setInterface()
        this.setWorld()

        this.sizes.on('resize', () =>
        {
            this.resize()
        })

        this.started = false
        this.previous = performance.now()
        this.update = this.update.bind(this)
        this.update()
    }

    setConfig()
    {
        this.config = {}

        // Debug
        this.config.debug = window.location.hash === '#debug'

        // Pixel ratio
        this.config.pixelRatio = Math.min(Math.max(window.devicePixelRatio, 1), 2)

        // Width and height
        const boundings = this.targetElement.getBoundingClientRect()
        this.config.width = boundings.width
        this.config.height = boundings.height || window.innerHeight
    }

    setDebug()
    {
        if(this.config.debug)
        {
            this.debug = new GUI()
        }
    }

    setStats()
    {
        if(this.config.debug)
        {
            this.stats = new Stats(true)
        }
    }

    setScene()
    {
        this.scene = new THREE.Scene()
    }

    setCamera()
    {
        this.camera = new Camera()
    }

    setRenderer()
    {
        this.renderer = new Renderer()

        this.targetElement.appendChild(this.renderer.instance.domElement)
    }

    setResources()
    {
        this.resources = new Resources(assets)
    }

    setInterface()
    {
        this.ui = new Interface(this)
    }

    setWorld()
    {
        this.world = new World(this)
    }

    /**
     * "Set sail": hand the controls over and bring the camera down
     */
    start()
    {
        if(this.started)
        {
            return
        }
        this.started = true

        this.camera.start()
        this.world.start()
    }

    update()
    {
        window.requestAnimationFrame(this.update)

        // Seconds since the last frame, capped so a background tab
        // coming back does not teleport the boat
        const now = performance.now()
        const dt = Math.min((now - this.previous) / 1000, 1 / 20)
        this.previous = now

        if(this.stats)
            this.stats.update()

        this.world.update(dt)
        this.camera.update(dt)
        this.world.lateUpdate(dt)
        this.ui.update(dt)
        this.renderer.update()
    }

    resize()
    {
        // Config
        const boundings = this.targetElement.getBoundingClientRect()
        this.config.width = boundings.width
        this.config.height = boundings.height

        this.config.pixelRatio = Math.min(Math.max(window.devicePixelRatio, 1), 2)

        if(this.camera)
            this.camera.resize()

        if(this.renderer)
            this.renderer.resize()
    }

    destroy()
    {

    }
}
