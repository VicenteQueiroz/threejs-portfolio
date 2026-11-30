/**
 * All the CV content lives here. The 3D world only decides *where* each
 * section is moored (see World/layout.js) — edit this file to change the text.
 */

export const profile = {
  name: "Vicente Queiroz",
  role: "Robotics Software Engineer",
  location: "Lisbon, Portugal",
  email: "vicentetqueiroz@gmail.com",
  linkedin: "https://www.linkedin.com/in/vicente-queiroz-969384170",
  github: "https://github.com/VicenteQueiroz",
  cv: `${import.meta.env.BASE_URL}assets/CV_Vicente_Queiroz.pdf`,
};

export const sections = [
  {
    id: "about",
    port: "Home Port",
    kicker: "Home Port · Lisbon",
    title: "Olá, I'm Vicente",
    lead: "Robotics Software Engineer based in Lisbon, Portugal.",
    paragraphs: [
      "I'm a Portuguese engineer who did my Masters in Taiwan. My thesis used deep learning to improve interaction with a companion robot.",
      "I started at MOV.AI by developing a web interface in React that can control, monitor, manage and simulate everything in a robotic environment. Then I focused on robotic navigation, using ROS, C++ and Python to develop and improve the navigation framework.",
      "Today I'm the robotics team leader at MOV.AI.",
    ],
    entries: [
      {
        role: "B.S. in Electrical Engineering and Computers",
        place: "University of Lisbon · Lisbon, Portugal",
        period: "until 2016",
        paragraphs: [
          "Learned the fundamentals of engineering — calculus, linear algebra, programming and numerical methods — and how to meet deadlines under high pressure. Experimented extensively with Arduino and Raspberry Pi to create basic prototypes.",
        ],
      },
      {
        role: "Intern · Visualization and Intelligent Multimodal Interfaces",
        place: "INESC-ID · Oeiras, Portugal",
        period: "Jul 2015 – Sep 2015",
        paragraphs: [
          "Developed two input device prototypes: a pen mouse for interacting with touch surfaces and a preliminary 3D glove for manipulating 3D virtual objects.",
        ],
      },
    ],
    links: [{ label: "Download CV (PDF)", href: profile.cv, primary: true }],
  },
  {
    id: "movai",
    port: "MOV.AI",
    kicker: "Work experience",
    title: "MOV.AI",
    lead: "The Robotics Engine Platform™ · 2019 – present",
    entries: [
      {
        role: "Robotics Team Leader",
        period: "Jan 2024 – present",
        paragraphs: [
          "Leading a team of four in robotics, overseeing robotic navigation, safety and simulation: advanced algorithms for precise navigation, safety protocols, and realistic virtual environments for testing.",
        ],
        bullets: [
          "Delivered heterogeneous fleets: the platform now supports different types of robots in the same fleet.",
          "Migrated the navigation stack from ROS1 to ROS2.",
        ],
      },
      {
        role: "Robotics Software Developer",
        period: "Jan 2019 – Jan 2024",
        paragraphs: [
          "Navigation algorithms that make it very easy to control a robot in many different scenarios, mainly in Python, C++ and ROS.",
        ],
        bullets: [
          "A generic algorithm for any type of robot kinematics to align with a desired pose, using nonlinear model predictive control.",
          "Deployed the platform at customer sites — a fleet of 10 AMRs in a major online retailer's warehouse in Sweden, and a forklift robot manufacturer in China.",
          "A control algorithm for a forklift robot to autonomously align with and pick up a pallet under real-time constraints, tested in Gazebo and then on the real robot.",
          "A graph-based navigation system in C++: link key points and trajectories into a graph and find the least-cost path to the goal.",
          "Obstacle avoidance in dynamic environments with the TEB and DWA local planners.",
          "A custom path planner in C++ with OMPL — draw paths, key points and areas in a web app and any AMR follows them, including Dubins curves for robots with a load attached.",
          "Built the web interface from scratch in JavaScript and React: a web-socket joystick, fleet dashboard, logger, admin app and task manager — plus the backend endpoints, with TDD and automated tests.",
        ],
      },
    ],
    links: [{ label: "mov.ai/technology", href: "https://mov.ai/technology/", primary: true }],
  },
  {
    id: "antoniq",
    port: "Antoniq Robotics",
    kicker: "Work experience",
    title: "Antoniq Robotics",
    lead: "An autonomous spraying robot for crop fields · 2025 – 2026",
    entries: [
      {
        role: "CTO (part-time)",
        period: "Aug 2025 – May 2026",
        paragraphs: ["Responsible for every technical decision of the company."],
        bullets: [
          "Defined the MVP and built a frontend app with ReactJS.",
          "Built a simulation world for Gazebo and did field testing in a blueberry crop field.",
          "Added the drivers to control the robot with a joystick.",
          "Implemented a state machine to control the pump, pressure and nozzles for the spraying mission.",
        ],
      },
      {
        role: "Robotics Software Engineer (part-time)",
        period: "Mar 2025 – Aug 2025",
        paragraphs: [
          "Implemented the whole architecture of the software stack of an autonomous spraying robot.",
        ],
        bullets: [
          "Integrated the communication layer between software and hardware with CANopen.",
          "ROS2 navigation with Nav2, and localization with GPS-RTK and odometry.",
          "Implemented the odometry calculation for an Ackermann drive.",
          "Used Docker containers to set up everything.",
        ],
      },
    ],
  },
  {
    id: "education",
    port: "Taipei",
    kicker: "Education & research",
    title: "National Taiwan University",
    lead: "Taipei, Taiwan · 2016 – 2018",
    entries: [
      {
        role: "M.S. in Electrical Engineering",
        period: "Sep 2016 – Jul 2018",
        place: "GPA 4.01 / 4.3",
        bullets: [
          "Researcher at the Advanced Control Laboratory. For my master's thesis I developed two deep-learning algorithms for a companion robot with Keras and TensorFlow: a human action recognition module for daily activities, and a model of a person's daily routines — so the robot can interact with more context awareness.",
          "Used an industrial robot arm to stack different shapes with C++ and OpenCV, and built a prototype robot that cleans beaches by picking up rubbish.",
          "Courses in optimal control, adaptive control, nonlinear systems and advanced process control: Lyapunov theory, state estimation, optimisation and calculus of variations.",
        ],
      },
      {
        role: "Teacher Assistant of Robotics",
        period: "Sep 2017 – Jan 2018",
        bullets: [
          "Lectured on forward and inverse kinematics of robot manipulators.",
          "Supervised students in their final projects, assignments and midterm exams.",
          "Maintained all the robotic equipment.",
        ],
      },
      {
        role: "Publication",
        period: "IEEE SMC 2017",
        paragraphs: [
          "“Visual servoing with time-delay compensation for humanoid mobile manipulator” — IEEE International Conference on Systems, Man, and Cybernetics, Banff, Canada.",
        ],
      },
    ],
  },
  {
    id: "skills",
    port: "Skills Reef",
    kicker: "Technical stack",
    title: "Skills Reef",
    lead: "Everything floating around here is fair game — bump into it.",
    tagGroups: [
      { label: "Programming languages", tags: ["Python", "C++", "JavaScript", "Matlab", "HTML", "CSS"] },
      {
        label: "Libraries & frameworks",
        tags: ["ROS2 / ROS1", "OMPL", "TensorFlow", "Keras", "OpenCV", "REST API", "WebSockets", "Redis", "Firebase", "GoogleTest", "rostest"],
      },
      { label: "Versioning & methodology", tags: ["GitHub", "GitHub Actions", "CI/CD", "Docker", "TDD", "Linters"] },
      { label: "Operating systems", tags: ["Linux", "Windows", "Bash scripting"] },
    ],
  },
  {
    id: "beyond",
    port: "Beyond the Code",
    kicker: "Soft skills",
    title: "Beyond the code",
    lead: "Languages, presenting and volunteering.",
    entries: [
      {
        role: "Languages",
        paragraphs: ["Portuguese and English. Intermediate Spanish. Basic French and Chinese."],
      },
      {
        role: "Presentation skills",
        paragraphs: ["Won the Best Presentation Award in a competition at the Advanced Control Laboratory."],
      },
      {
        role: "Volunteering",
        paragraphs: [
          "Spent one month in Tanzania as a volunteer teacher in a charity school.",
          "Volunteered at REFOOD, an organization that helps families in need by collecting leftover food from food establishments.",
        ],
      },
    ],
  },
  {
    id: "contact",
    port: "The Lighthouse",
    kicker: "Contact",
    title: "Send a signal",
    lead: "Want to talk robots, navigation or anything else? I'd love to hear from you.",
    links: [
      { label: profile.email, href: `mailto:${profile.email}`, primary: true },
      { label: "LinkedIn", href: profile.linkedin },
      { label: "GitHub", href: profile.github },
      { label: "Download CV (PDF)", href: profile.cv },
    ],
  },
];

export const sectionById = Object.fromEntries(sections.map((s) => [s.id, s]));

/** Labels painted on the crates floating around the Skills Reef. */
export const skillCrates = [
  "Python",
  "C++",
  "JavaScript",
  "ROS 2",
  "OMPL",
  "TensorFlow",
  "Keras",
  "OpenCV",
  "Docker",
  "Linux",
  "Redis",
  "CI/CD",
  "TDD",
  "Matlab",
];
