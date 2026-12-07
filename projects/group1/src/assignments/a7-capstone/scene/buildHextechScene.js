import { SceneNode } from "./SceneNode.js";


/** 
 * This constructs the 4 level Hierarchy and surronding lab nodes.
 * Acccepts meshes and materials so they can be added. Also so that loaded
 * OBJ/MTL will be added without modyfing transform hierarchy logic.
 */

export function buildHextechScene(meshes = {}, materials = {}){
    const root = new SceneNode("LabRoot");
    
    // surronding the arcane lab architecture
    const labFloor = root.addChild(
        new SceneNode("LabFloor", {
            mesh: meshes.floor ?? null, 
            material: materials.stone ?? {color: [1.0, 1.0, 1.0]},
        })
    );
    labFloor.position = [0, -0.05, 0];
    labFloor.scale = [20, 0.1, 20];

    const sphere = root.addChild(
        new SceneNode("SphereCheck", {
            mesh: meshes.sphere ?? null,
            material: materials.glass ?? { color: [0.5, 0.98, 0.76]},
        })
    ) 
    sphere.position = [2.1, 1.2, -1.8]
    // sphere.position = [0, 1, 0]
    sphere.scale = [0.5, 0.7, 0.5]
    sphere.rotation = [0, -1, 0]

    const spot1 = sphere.addChild(
        new SceneNode("spot1", {
            mesh: meshes.sphere ?? null, 
            material: materials.glass ?? {color: [0.65, 0.31, 0.88]},
        })
    )
    spot1.scale = [0.5, 0.35, 0.14]
    spot1.position = [0, 0, 0.55]

    const labWalls = root.addChild(
        new SceneNode("LabWalls", {
            mesh: meshes.walls ?? null, 
            material: materials.plaster ?? {color: [1.0, 1.0, 1.0]},
        })
    );
    labWalls.position = [0, 0, -7.7] 
    labWalls.scale = [20, 17, 0.1]

    const labWallLeft = root.addChild(
        new SceneNode("LabWallLeft", {
            mesh: meshes.walls ?? null, 
            material: materials.plaster ?? {color: [1.0, 1.0, 1.0]},
        })
    );
    labWallLeft.position = [-7.7, 0, 0] 
    labWallLeft.scale = [0.1, 17, 20]

    const labWallRight = root.addChild(
        new SceneNode("LabWallRight", {
            mesh: meshes.walls ?? null, 
            material: materials.plaster ?? {color: [1.0, 1.0, 1.0]},
        })
    );
    labWallRight.position = [7.7, 0, 0] 
    labWallRight.scale = [0.1, 17, 20]

    const labWallBack = root.addChild(
        new SceneNode("LabWallBack", {
            mesh: meshes.walls ?? null, 
            material: materials.plaster ?? {color: [1.0, 1.0, 1.0]},
        })
    );
    labWallBack.position = [0, 0, 7.7] 
    labWallBack.scale = [20, 17, 0.1]

    const diamondWindow = root.addChild(
        new SceneNode("DiamondWindow", {
            mesh: meshes.window ?? null, 
            material: materials.glass ?? {color: [1.0, 1.0, 1.0]},
        })
    );
    diamondWindow.position = [0, 1, 0]

    const pipe1 = root.addChild( 
        new SceneNode("firstPipe", {
            mesh: meshes.outerRing ?? null, 
            material: materials.runicBrass ?? {color: [0.78, 0.66, 0.43]}
        })
    )
    pipe1.position = [0, 0, -7.4] 
    pipe1.scale = [2, 300, 3]

    const pipe2 = root.addChild( 
        new SceneNode("secondPipe", {
            mesh: meshes.outerRing ?? null, 
            material: materials.runicBrass ?? {color: [0.78, 0.66, 0.43]}
        })
    )
    pipe2.position = [0, 0, -7.4] 
    pipe2.scale = [2.17, 300, 3]

    const pipe3 = root.addChild( 
        new SceneNode("thirdPipe", {
            mesh: meshes.outerRing ?? null, 
            material: materials.runicBrass ?? {color: [0.78, 0.66, 0.43]}
        })
    )
    pipe3.position = [0, 0, -7.4] 
    pipe3.scale = [2.34, 300, 3]

    const door = root.addChild(
        new SceneNode("door", {
            mesh: meshes.walls ?? null, 
            material: materials.wood ?? {color: [0.29, 0.16, 0.03]}
        })
    )
    door.position = [0, 0, 7.6]
    door.scale = [2, 7, 0.1]

    const door2 = root.addChild(
        new SceneNode("door2", {
            mesh: meshes.walls ?? null, 
            material: materials.wood ?? {color: [0.1, 0.06, 0.008]}
        })
    )
    door2.position = [0, 0, 7.55]
    door2.scale = [0.05, 7, 0.1]

    const lKnob = root.addChild(
        new SceneNode("leftKnob", {
            mesh: meshes.sphere ?? null, 
            material: materials.runicBrass ?? {color: [0.65, 0.55, 0.35]}
        })
    )
    lKnob.position = [0.15, 1, 7.5]
    lKnob.scale = [0.1, 0.1, 0.1]

    const rKnob = root.addChild(
        new SceneNode("rightKnob", {
            mesh: meshes.sphere ?? null, 
            material: materials.runicBrass ?? {color: [0.65, 0.55, 0.35]}
        })
    )
    rKnob.position = [-0.15, 1, 7.5]
    rKnob.scale = [0.1, 0.1, 0.1]

    //if(state.bb8){
        const bb8EasterEgg = root.addChild(
            new SceneNode("BB8EasterEgg", {
                mesh: meshes.bb8 ?? null, 
                material: materials.bb8 ?? {color: [0.99, 0.63, 0.8]},
            })
        );
        bb8EasterEgg.position = [-4.3, 0.7, -3.5];
//         bb8EasterEgg.position = [0, 0.65, 0]     //BB-4 designing
        bb8EasterEgg.scale = [0.65, 0.65, 0.65];
    //}

    // Level 1: central workbench
    const workbench = root.addChild(
    new SceneNode("Workbench", {
        mesh: meshes.workbench ?? null,
        material: materials.wood ?? {color: [1.0, 1.0, 1.0]},
    })
);
workbench.position = [0, 0.45, -2];
workbench.scale = [2.4, 0.9, 1.5];

const workbenchL = workbench.addChild(
    new SceneNode("WorkbenchLeft", {
        mesh: meshes.workbench ?? null,
        material: materials.wood ?? {color: [1.0, 1.0, 1.0]},
    })
)
workbenchL.position = [-0.85, 0.001, 0.23]
workbenchL.scale = [0.85, 1, 1.5] 
workbenchL.rotation = [0, -1, 0]

const workbenchR = workbench.addChild(
    new SceneNode("WorkbenchLeft", {
        mesh: meshes.workbench ?? null,
        material: materials.wood ?? {color: [1.0, 1.0, 1.0]},
    })
)
workbenchR.position = [0.85, 0.002, 0.23]
workbenchR.scale = [0.85, 1, 1.5] 
workbenchR.rotation = [0, 1, 0]

const box1 = workbench.addChild(
    new SceneNode("Box1", {
        mesh: meshes.workbench ?? null, 
        material: materials.wood ?? {color: [1.0, 1.0, 1.0]}
    })
)
box1.position = [-1.2, 1, 0.5]
box1.scale = [0.3, 1, 0.3]
box1.rotation = [0, -1, 0]

const box2 = workbench.addChild(
    new SceneNode("Box2", {
        mesh: meshes.workbench ?? null, 
        material: materials.wood ?? {color: [1.0, 1.0, 1.0]}
    })
)
box2.position = [-0.8, 0.7, 0.5]
box2.scale = [0.2, 0.5, 0.2]
box2.rotation = [0, -1, 0]

const box3 = workbench.addChild(
    new SceneNode("Box3", {
        mesh: meshes.workbench ?? null, 
        material: materials.wood ?? {color: [0.45, 0.05, 0.08]}
    })
)
box3.scale = [0.5, 2, 0.5]
box3.position = [1.2, 0.7, 0.5]
box3.rotation = [0, 1, 0]

const paper1 = workbench.addChild(
    new SceneNode("paper1", {
        mesh: meshes.workbench ?? null, 
        material: materials.paper ?? {color: [1.0, 1.0, 1.0]}
    })
)
paper1.position = [-0.5, 0.27, 0.1]
paper1.scale = [0.2, 0.5, 0.4]
paper1.rotation = [0, 0.2, 0]

const paper2 = workbench.addChild(
    new SceneNode("paper2", {
        mesh: meshes.workbench ?? null, 
        material: materials.paper ?? {color: [.9, .9, .9]}
    })
)
paper2.position = [0.5, -0.7, 1.5]
paper2.scale = [0.2, 0.5, 0.4]
paper2.rotation = [0, -0.7, 0]

const paperStack = workbench.addChild(
    new SceneNode("paperStack", {
        mesh: meshes.workbench ?? null, 
        material: materials.paper ?? {color: [.9, .9, .9]}
    })
)
paperStack.position = [0.5, 0.5, -0.15]
paperStack.scale = [0.2, 0.5, 0.4]
paperStack.rotation = [0, -0.3, 0]

// Level 2: Outer Brass Gimbal Ring (child of workbench)
const outerRing = workbench.addChild(
    new SceneNode("OuterBrassRing", {
        mesh: meshes.outerRing ?? null,
        material: materials.brass ?? {color: [0.78, 0.66, 0.43]},

    })
);
outerRing.position = [0, 1.35, 0];
outerRing.scale = [1 / 2.4, 1 / 1.5, 1 / 1.5];

// Level 3: Inner Ring (Child of outerBrassRing)
const middleRing = outerRing.addChild(
    new SceneNode("MiddleRunicRing", {
      mesh: meshes.outerRing ?? null,
      material: materials.runicBrass ?? { color: [0.65, 0.55, 0.35] },
    })
  );
  middleRing.scale = [0.8, 0.8, 0.8];


// Level 3: Inner Ring (Child of outerBrassRing)
const innerRing = outerRing.addChild(
    new SceneNode("InnerRunicRing", {
      mesh: meshes.innerRing ?? null,
      material: materials.runicBrass ?? { color: [0.65, 0.55, 0.35] },
    })
  );
  innerRing.scale = [0.6, 0.6, 0.6];

// level 4: floating hextech crystal (child of innerrunicring)
const crystal = workbench.addChild(
    new SceneNode("HexTechCrystal", {
      mesh: meshes.crystal ?? null,
      material: materials.crystal ?? { color: [0.56, 0.93, 1.0] },
    })
  );
  crystal.position = [0, 1.3, 0];
  crystal.scale = [0.1, 0.25, 0.1];

const dresser = root.addChild( 
    new SceneNode("dresser", {
        mesh: meshes.workbench ?? null, 
        material: materials.wood ?? { color: [1.0, 1.0, 1.0]} 
    })
)
dresser.position = [-7.1, 2, -5]
dresser.scale = [1, 4, 2]

const dresLeft = dresser.addChild(
    new SceneNode("leftD", {
        mesh: meshes.workbench ?? null, 
        material: materials.wood ?? { color: [1.0, 1.0, 1.0]}
    })
)
dresLeft.position = [0.45, 0.15, 0.25] 
dresLeft.scale = [0.45, 0.65, 0.45]

const dresRight = dresser.addChild(
    new SceneNode("rightD", {
        mesh: meshes.workbench ?? null, 
        material: materials.wood ?? { color: [1.0, 1.0, 1.0]}
    })
)
dresRight.position = [0.45, 0.15, -0.25] 
dresRight.scale = [0.45, 0.65, 0.45]

const drawtop = dresser.addChild(
    new SceneNode("topdrawer", {
        mesh: meshes.workbench ?? null, 
        material: materials.wood ?? { color: [1.0, 1.0, 1.0]}
    })
)
drawtop.position = [0.5, -0.26, 0] 
drawtop.scale = [0.45, 0.125, 0.95]

const drawbot = dresser.addChild(
    new SceneNode("botdrawer", {
        mesh: meshes.workbench ?? null, 
        material: materials.wood ?? { color: [1.0, 1.0, 1.0]}
    })
)
drawbot.position = [0.5, -0.42, 0] 
drawbot.scale = [0.45, 0.125, 0.95]

const dresLK = dresser.addChild(
        new SceneNode("leftKnobDres", {
            mesh: meshes.sphere ?? null, 
            material: materials.runicBrass ?? {color: [0.78, 0.66, 0.43]}
        })
    )
dresLK.position = [0.8, .12, 0.15]
dresLK.scale = [0.1, 0.2, 0.05]

const dresRK = dresser.addChild(
        new SceneNode("rightKnobDres", {
            mesh: meshes.sphere ?? null, 
            material: materials.runicBrass ?? {color: [0.78, 0.66, 0.43]}
        })
    )
dresRK.position = [0.8, .12, -0.1]
dresRK.scale = [0.1, 0.2, 0.05]

const dresTK = dresser.addChild(
        new SceneNode("topKnobDres", {
            mesh: meshes.sphere ?? null, 
            material: materials.runicBrass ?? {color: [0.78, 0.66, 0.43]}
        })
    )
dresTK.position = [0.8, -.27, 0]
dresTK.scale = [0.1, 0.03, 0.4]

const dresBK = dresser.addChild(
        new SceneNode("bottomKnobDres", {
            mesh: meshes.sphere ?? null, 
            material: materials.runicBrass ?? {color: [0.78, 0.66, 0.43]}
        })
    )
dresBK.position = [0.8, -.42, 0]
dresBK.scale = [0.1, 0.03, 0.4]


return {
    root, 
    nodes: {
        labFloor,
        labWalls,
        labWallBack,
        labWallLeft,
        labWallRight,
        diamondWindow,
        bb8EasterEgg,
        workbench,
        workbenchR,
        workbenchL,
        outerRing,
        middleRing,
        innerRing,
        crystal,
        paper1,
        paper2,
        paperStack,
        diamondWindow,
        box1, 
        box2,
        box3,
        dresLeft,
        dresRight,
        dresser,
        dresBK,
        dresLK,
        dresTK,
        door,
        door2,
        drawbot,
        drawtop

    },
};
}