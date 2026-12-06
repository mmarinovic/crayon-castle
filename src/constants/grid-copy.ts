import { BrandGrape, BrandPink, BrandSun, Ink } from "./brand.ts"

export const GridPictureNames = [
  "house",
  "boat",
  "fish",
  "tree",
  "rocket",
  "cat",
  "sailboat",
  "car",
  "robot",
  "heart",
  "cup"
] as const
export type GridPictureName = (typeof GridPictureNames)[number]

export interface GridPicture {
  readonly name: GridPictureName
  readonly size: number
  readonly paths: ReadonlyArray<ReadonlyArray<readonly [number, number]>>
}

export const GridPictures: ReadonlyArray<GridPicture> = [
  {
    name: "house",
    size: 4,
    paths: [
      [
        [0, 2],
        [2, 0],
        [4, 2],
        [0, 2]
      ],
      [
        [1, 2],
        [1, 4],
        [3, 4],
        [3, 2]
      ],
      [
        [2, 4],
        [2, 3]
      ]
    ]
  },
  {
    name: "boat",
    size: 4,
    paths: [
      [
        [0, 2],
        [1, 3],
        [3, 3],
        [4, 2],
        [0, 2]
      ],
      [
        [2, 2],
        [2, 0],
        [3, 1],
        [2, 1]
      ]
    ]
  },
  {
    name: "fish",
    size: 4,
    paths: [
      [
        [0, 2],
        [1, 1],
        [2, 1],
        [3, 2],
        [2, 3],
        [1, 3],
        [0, 2]
      ],
      [
        [3, 2],
        [4, 1],
        [4, 3],
        [3, 2]
      ]
    ]
  },
  {
    name: "tree",
    size: 4,
    paths: [
      [
        [2, 0],
        [0, 2],
        [4, 2],
        [2, 0]
      ],
      [
        [1, 2],
        [1, 3],
        [3, 3],
        [3, 2]
      ],
      [
        [2, 3],
        [2, 4]
      ]
    ]
  },
  {
    name: "rocket",
    size: 5,
    paths: [
      [
        [1, 1],
        [2, 0],
        [3, 1],
        [3, 4],
        [1, 4],
        [1, 1]
      ],
      [
        [1, 3],
        [0, 4],
        [1, 4]
      ],
      [
        [3, 3],
        [4, 4],
        [3, 4]
      ],
      [
        [2, 4],
        [2, 5]
      ]
    ]
  },
  {
    name: "cat",
    size: 5,
    paths: [
      [
        [1, 1],
        [1, 0],
        [2, 1],
        [3, 1],
        [4, 0],
        [4, 1],
        [4, 4],
        [1, 4],
        [1, 1]
      ],
      [
        [0, 3],
        [1, 3]
      ],
      [
        [4, 3],
        [5, 3]
      ],
      [
        [2, 3],
        [3, 3]
      ]
    ]
  },
  {
    name: "sailboat",
    size: 5,
    paths: [
      [
        [0, 3],
        [1, 4],
        [4, 4],
        [5, 3],
        [0, 3]
      ],
      [
        [2, 3],
        [2, 0],
        [4, 2],
        [2, 2]
      ],
      [
        [0, 5],
        [5, 5]
      ]
    ]
  },
  {
    name: "car",
    size: 6,
    paths: [
      [
        [0, 4],
        [0, 3],
        [1, 3],
        [2, 2],
        [4, 2],
        [5, 3],
        [6, 3],
        [6, 4],
        [0, 4]
      ],
      [
        [1, 4],
        [1, 5],
        [2, 5],
        [2, 4]
      ],
      [
        [4, 4],
        [4, 5],
        [5, 5],
        [5, 4]
      ],
      [
        [3, 2],
        [3, 3]
      ]
    ]
  },
  {
    name: "robot",
    size: 6,
    paths: [
      [
        [2, 0],
        [4, 0],
        [4, 2],
        [2, 2],
        [2, 0]
      ],
      [
        [1, 2],
        [5, 2],
        [5, 5],
        [1, 5],
        [1, 2]
      ],
      [
        [2, 5],
        [2, 6]
      ],
      [
        [4, 5],
        [4, 6]
      ],
      [
        [1, 3],
        [0, 4]
      ],
      [
        [5, 3],
        [6, 4]
      ]
    ]
  },
  {
    name: "heart",
    size: 6,
    paths: [
      [
        [3, 2],
        [4, 1],
        [5, 1],
        [6, 2],
        [6, 3],
        [3, 6],
        [0, 3],
        [0, 2],
        [1, 1],
        [2, 1],
        [3, 2]
      ]
    ]
  },
  {
    name: "cup",
    size: 6,
    paths: [
      [
        [1, 1],
        [1, 5],
        [4, 5],
        [4, 1],
        [1, 1]
      ],
      [
        [4, 2],
        [5, 2],
        [6, 3],
        [5, 4],
        [4, 4]
      ],
      [
        [2, 0],
        [3, 1]
      ],
      [
        [0, 6],
        [6, 6]
      ]
    ]
  }
]

export const GridColors = {
  paper: "#FFFFFF",
  grid: "#D8E8FF",
  dot: "#9AA6D8",
  ink: Ink,
  pen: BrandGrape,
  current: "#FFF1B8",
  wrong: BrandPink,
  anchor: BrandSun,
  label: "#615B8C",
  done: "#FFF7D6"
} as const
