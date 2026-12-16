const additionalCases = {
  "stitching": [
    {
      "key": "stitch-015656",
      "name": "Canopy seams",
      "layers": {
        "combined": "Top + bottom (ERP)",
        "input1": "Top view (ERP)",
        "input2": "Bottom view (ERP)",
        "gt": "Ground truth",
        "wssn": "WSSN",
        "pixelstitch": "PixelStitch",
        "lorikeet": "Lorikeet"
      },
      "baseline": "combined",
      "detail": true,
      "split": 52,
      "look": "Drag across the canopy struts. Cyan and amber trace the bounds of the two projected inputs."
    },
    {
      "key": "x5-0015-f000043",
      "name": "Courtside fence",
      "layers": {
        "studio": "Insta360 Studio",
        "lorikeet": "Lorikeet"
      },
      "baseline": "studio",
      "detail": true,
      "split": 25,
      "look": "Follow the diagonal wires across the fence. The two panoramas use the same recorded Insta360 X5 frame."
    },
    {
      "key": "dji-0319-f000178",
      "name": "Pavilion supports",
      "layers": {
        "studio": "DJI Studio",
        "lorikeet": "Lorikeet"
      },
      "baseline": "studio",
      "detail": true,
      "split": 27,
      "look": "Follow the near columns and roof edges. The DJI Studio and Lorikeet frames are matched by timestamp (approximately 13 ms apart)."
    }
  ],
  "super-resolution": [
    {
      "key": "sr-028246",
      "name": "Wooden chairs",
      "layers": {
        "lr": "Low resolution",
        "gt": "Ground truth",
        "omnissr": "OmniSSR",
        "osrlldm": "OSRLLDM",
        "lorikeet": "Lorikeet"
      },
      "baseline": "osrlldm",
      "detail": true,
      "split": 67,
      "look": "Look at the window frame behind the chairs and the thin edges between the chair slats."
    },
    {
      "key": "sr-023502",
      "name": "Building façade",
      "layers": {
        "lr": "Low resolution",
        "gt": "Ground truth",
        "omnissr": "OmniSSR",
        "osrlldm": "OSRLLDM",
        "lorikeet": "Lorikeet"
      },
      "baseline": "omnissr",
      "detail": true,
      "split": 74,
      "look": "Compare the small windows and repeating lines across the scaffolding."
    }
  ],
  "depth": [
    {
      "key": "depth-004432",
      "name": "Plant silhouette",
      "camera": [-51, -18],
      "sphereSweep": [2, 99],
      "layers": {
        "input": "Input panorama",
        "gt": "Ground truth",
        "vggt-360": "VGGT-360",
        "panda": "PanDA",
        "mtpano": "MTPano",
        "dap": "DAP",
        "lorikeet": "Lorikeet"
      },
      "baseline": "mtpano",
      "detail": true,
      "split": 32,
      "look": "Inspect the separation between the thin leaves and the surrounding wall and floor."
    },
    {
      "key": "depth-004430",
      "name": "Chair legs",
      "layers": {
        "input": "Input panorama",
        "gt": "Ground truth",
        "panda": "PanDA",
        "vggt-360": "VGGT-360",
        "mtpano": "MTPano",
        "dap": "DAP",
        "lorikeet": "Lorikeet"
      },
      "baseline": "dap",
      "detail": true,
      "split": 20,
      "look": "Follow the thin chair legs and the gaps beneath the seats."
    }
  ],
  "normals": [
    {
      "key": "normal-004429",
      "name": "Dining furniture",
      "layers": {
        "input": "Input panorama",
        "gt": "Ground truth",
        "panonormal": "PanoNormal",
        "mtpano": "MTPano",
        "lorikeet": "Lorikeet"
      },
      "baseline": "panonormal",
      "detail": true,
      "split": 72,
      "look": "Compare the chair legs, shelving, and transitions between horizontal and vertical surfaces."
    },
    {
      "key": "normal-urb-000689",
      "name": "Balconies",
      "layers": {
        "input": "Input panorama",
        "gt": "Ground truth",
        "panonormal": "PanoNormal",
        "mtpano": "MTPano",
        "lorikeet": "Lorikeet"
      },
      "baseline": "mtpano",
      "detail": true,
      "split": 56,
      "look": "Follow the window recesses and projecting balconies on the curved façade."
    }
  ],
  "instances": [
    {
      "key": "seg-007952",
      "name": "City block",
      "layers": {
        "input": "Input panorama",
        "gt": "Ground truth",
        "gen2seg": "gen2seg",
        "multipanowise": "MultiPanoWise",
        "mask2former": "Mask2Former",
        "lorikeet": "Lorikeet"
      },
      "baseline": "multipanowise",
      "detail": true,
      "split": 54,
      "look": "Compare how neighboring buildings and the street are separated. Colors identify instances within each prediction."
    },
    {
      "key": "seg-006322",
      "name": "Market crossing",
      "layers": {
        "input": "Input panorama",
        "gt": "Ground truth",
        "gen2seg": "gen2seg",
        "mask2former": "Mask2Former",
        "multipanowise": "MultiPanoWise",
        "lorikeet": "Lorikeet"
      },
      "baseline": "mask2former",
      "detail": true,
      "split": 58,
      "look": "Compare the continuity of the road boundary and the outlines of the surrounding storefronts."
    }
  ],
  "inpainting": [
    {
      "key": "inpainting-023871",
      "name": "Dining-room reflections",
      "layers": {
        "input": "Masked input",
        "gt": "Ground truth",
        "mask": "Mask",
        "panodiffusion": "PanoDiffusion",
        "par": "PAR",
        "canvas360": "Canvas360",
        "lorikeet": "Lorikeet"
      },
      "baseline": "canvas360",
      "detail": true,
      "split": 30,
      "look": "Inspect the chair silhouettes and the continuity of the light on the floor beneath the table.",
      "prompt": "Complete the masked area so it matches the scene. The scene is a modern, well-lit interior space with a warm and minimalist aesthetic, featuring a mix of wooden furniture, reflective surfaces, and soft lighting. The room is defined by a glossy herringbone-patterned wooden floor that extends throughout, a pink ceiling with recessed lighting, and a variety of functional and decorative elements including bookshelves, cabinets, green chairs, and framed artwork. Overhead, the ceiling is painted pink and includes recessed lights and a built-in shelving unit, while the floor is made of polished wood that reflects the surrounding objects and ambient light, creating a bright and cohesive atmosphere.",
      "maskOutline": true
    }
  ],
  "outpainting": [
    {
      "key": "outpainting-017487",
      "name": "Warm interior",
      "layers": {
        "input": "Partial input",
        "gt": "Ground truth",
        "mask": "Mask",
        "panodiffusion": "PanoDiffusion",
        "par": "PAR",
        "canvas360": "Canvas360",
        "lorikeet": "Lorikeet"
      },
      "baseline": "canvas360",
      "detail": false,
      "split": 48,
      "look": "Compare how the added ceiling, shelves, and furniture meet the observed part of the room.",
      "prompt": "Expand this wide-angle photo into a complete 360-degree panorama. This cozy indoor space blends warm wooden elements with vibrant accents, featuring a mix of functional and decorative objects such as bookshelves, a wooden cabinet, a spiral staircase, and a modern bathroom with hexagonal tiles. Overhead, recessed lights and a circular ceiling fixture illuminate the room, while the ceiling itself is visible in some areas, revealing a mix of wooden and tiled surfaces; underfoot, the floor transitions between hexagonal wooden tiles and a tiled wall, with a glimpse of the sky through a window. The lighting is soft and ambient, suggesting a calm, late afternoon atmosphere within a thoughtfully designed, multi-functional interior.",
      "maskOutline": true
    },
    {
      "key": "outpainting-019390-2",
      "name": "Skylit bathroom",
      "layers": {
        "input": "Partial input",
        "mask": "Mask",
        "gt": "Ground truth",
        "panodiffusion": "PanoDiffusion",
        "par": "PAR",
        "canvas360": "Canvas360",
        "lorikeet": "Lorikeet"
      },
      "baseline": "canvas360",
      "detail": false,
      "split": 48,
      "look": "Follow the skylight and the curved wall through the generated portion of the panorama.",
      "prompt": "Input: a full equirectangular panorama with a black masked region indicating the area to expand. Task: ERP outpainting. Generate the surrounding 360-degree scene. The scene is a modern, minimalist interior, likely a bathroom or kitchen space, characterized by clean lines and geometric design elements such as hexagonal tiles on the floor and walls. Overhead, a skylight and recessed lighting provide bright, even illumination, while the ceiling features a mix of wooden and metallic hexagonal panels; underfoot, the floor is composed of dark hexagonal tiles or a light-colored geometric pattern, contributing to the space's sleek and contemporary aesthetic.",
      "maskOutline": true
    }
  ],
  "addition": [
    {
      "key": "addition-add-001",
      "name": "Bedside table",
      "layers": {
        "input": "Input panorama",
        "se360": "SE360",
        "kontext": "FLUX.1 Kontext-dev",
        "lorikeet": "Lorikeet"
      },
      "baseline": "input",
      "detail": true,
      "split": 14,
      "look": "Look at the placement of the new nightstand beside the bed and at the nearby carpet.",
      "prompt": "add a dark brown wooden nightstand with a single drawer and ornate legs, placed next to the bed"
    },
    {
      "key": "addition-add-002",
      "name": "Painting above the bed",
      "layers": {
        "input": "Input panorama",
        "se360": "SE360",
        "kontext": "FLUX.1 Kontext-dev",
        "lorikeet": "Lorikeet"
      },
      "baseline": "input",
      "detail": true,
      "split": 43,
      "look": "Check the position of the added frame relative to the bed and the two wall sconces.",
      "prompt": "add a framed abstract painting with geometric shapes and blue tones hangs on the wall above the bed"
    }
  ],
  "erasure": [
    {
      "key": "erasure-era-028",
      "name": "Red bed",
      "layers": {
        "input": "Input panorama",
        "se360": "SE360",
        "kontext": "FLUX.1 Kontext-dev",
        "lorikeet": "Lorikeet"
      },
      "baseline": "input",
      "detail": true,
      "split": 30,
      "look": "Follow the tile joins across the area cleared by the edit.",
      "prompt": "remove a red bed with floral patterned bedding positioned centrally in the room"
    },
    {
      "key": "erasure-era-004",
      "name": "Red entry rug",
      "layers": {
        "input": "Input panorama",
        "se360": "SE360",
        "kontext": "FLUX.1 Kontext-dev",
        "lorikeet": "Lorikeet"
      },
      "baseline": "input",
      "detail": true,
      "split": 62,
      "look": "Follow the tile joints and reflections across the floor where the rug was removed.",
      "prompt": "remove a small red rug with a dark border lies on the floor, in front of the door"
    }
  ],
  "scene-understanding": [
    {
      "key": "capc-017091",
      "name": "Indoor gathering space",
      "captionPhoto": "capc-017091",
      "captions": {
        "Lorikeet": {
          "text": "This is an indoor space with a calm and composed atmosphere, featuring a strong wooden decor style. The floor is covered with dark wooden flooring, on which several wooden chairs and a table are placed, alongside a white multi-compartment shelving unit. In the room, there is a dark wooden bookshelf, next to which stands a white shelving unit and a potted plant. Between the bookshelf and the shelving unit, there is a table lamp. In the distance, a window and a skylight are visible. The ceiling is fitted with round recessed lights, casting soft light onto the floor and furniture.",
          "spans": [
            {
              "start": 126,
              "end": 146,
              "kind": "accurate"
            },
            {
              "start": 157,
              "end": 190,
              "kind": "accurate"
            },
            {
              "start": 213,
              "end": 252,
              "kind": "accurate"
            },
            {
              "start": 276,
              "end": 299,
              "kind": "accurate"
            },
            {
              "start": 348,
              "end": 362,
              "kind": "accurate"
            },
            {
              "start": 364,
              "end": 430,
              "kind": "uncertain"
            },
            {
              "start": 449,
              "end": 457,
              "kind": "accurate"
            },
            {
              "start": 462,
              "end": 472,
              "kind": "uncertain"
            },
            {
              "start": 513,
              "end": 534,
              "kind": "accurate"
            }
          ]
        },
        "Qwen3.8-27B": {
          "text": "The panoramic view reveals a modern interior space with a striking, curved wooden ceiling featuring rich, dark grain patterns and recessed lighting. The room has light-colored walls and a smooth floor, creating a bright, open atmosphere. On the left, a wooden staircase with metal railings ascends, while built-in white shelving units line the lower right wall, holding a few decorative items. Large windows on the right side allow natural light to flood the area, complemented by small circular wall sconces. A potted plant adds a touch of greenery near the base of the stairs, enhancing the contemporary aesthetic of the multi-level living space.",
          "spans": [
            {
              "start": 68,
              "end": 147,
              "kind": "inaccurate"
            },
            {
              "start": 162,
              "end": 200,
              "kind": "accurate"
            },
            {
              "start": 251,
              "end": 297,
              "kind": "inaccurate"
            },
            {
              "start": 305,
              "end": 334,
              "kind": "accurate"
            },
            {
              "start": 394,
              "end": 407,
              "kind": "accurate"
            },
            {
              "start": 432,
              "end": 463,
              "kind": "uncertain"
            },
            {
              "start": 481,
              "end": 508,
              "kind": "uncertain"
            },
            {
              "start": 510,
              "end": 524,
              "kind": "accurate"
            },
            {
              "start": 550,
              "end": 577,
              "kind": "inaccurate"
            }
          ]
        }
      }
    },
    {
      "key": "capc-024649",
      "name": "Contemporary interior",
      "captionPhoto": "capc-024649",
      "captions": {
        "Lorikeet": {
          "text": "This is an indoor space with a quiet and tidy atmosphere, featuring a modern minimalist style. The floor is covered with beige or light-colored hexagonal tiles, and a wooden dining table and several chairs are visible on the floor, alongside a wooden shelving unit. A white pillar stands in the scene, next to which is a white bookshelf holding books. In the distance, there is a window, and near the foreground, there are circular recessed lights. The ceiling is light-colored, with a circular ceiling light installed in the center, providing bright and evenly distributed lighting.",
          "spans": [
            {
              "start": 121,
              "end": 159,
              "kind": "accurate"
            },
            {
              "start": 165,
              "end": 205,
              "kind": "accurate"
            },
            {
              "start": 242,
              "end": 264,
              "kind": "accurate"
            },
            {
              "start": 266,
              "end": 280,
              "kind": "accurate"
            },
            {
              "start": 319,
              "end": 350,
              "kind": "accurate"
            },
            {
              "start": 378,
              "end": 386,
              "kind": "accurate"
            },
            {
              "start": 423,
              "end": 447,
              "kind": "accurate"
            },
            {
              "start": 544,
              "end": 582,
              "kind": "uncertain"
            }
          ]
        },
        "Qwen3.8-27B": {
          "text": "This panoramic view captures a modern, open-concept interior featuring a prominent spiral staircase with dark wooden steps and railings. The walls are adorned with white hexagonal tiles, creating a geometric contrast to the organic curves of the architecture. A large window allows natural light to flood the space, illuminating a colorful abstract rug on the floor. Built-in wooden shelving units line the walls, holding books and decorative items, while recessed lighting fixtures provide ambient illumination throughout the room.",
          "spans": [
            {
              "start": 71,
              "end": 135,
              "kind": "inaccurate"
            },
            {
              "start": 141,
              "end": 185,
              "kind": "accurate"
            },
            {
              "start": 224,
              "end": 258,
              "kind": "uncertain"
            },
            {
              "start": 260,
              "end": 274,
              "kind": "accurate"
            },
            {
              "start": 282,
              "end": 314,
              "kind": "uncertain"
            },
            {
              "start": 329,
              "end": 365,
              "kind": "inaccurate"
            },
            {
              "start": 367,
              "end": 397,
              "kind": "accurate"
            },
            {
              "start": 414,
              "end": 448,
              "kind": "uncertain"
            },
            {
              "start": 456,
              "end": 482,
              "kind": "accurate"
            }
          ]
        }
      }
    }
  ]
};
