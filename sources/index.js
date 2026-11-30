import './style.css'
import Experience from './Experience/Experience.js'

const experience = new Experience({
    targetElement: document.querySelector('.experience')
})

// Handy in the console: experience.world.boat, experience.world.sailTo('movai')…
window.experience = experience
