import { dishList } from './consts/snap'

// RF-302: the score counts only olive, rapeseed and sesame oil (scoring spec 6.2), and the app can't know which oil is on
// a dish. So a dish in the list counts as healthy oils only if its name says one of them.
const countedOils = /olive oil|rapeseed oil|canola oil|sesame oil|zeytun yağı|raps yağı|küncüt yağı|オリーブ油|オリーブオイル|なたね油|ごま油/i

describe('the dish list and healthy oils', () => {
  it('counts an oil only when the name of the dish says which one', () => {
    const unnamed = Object.values(dishList)
      .flat()
      .filter((dish) => dish.goodGroups.includes('healthyOils') && !countedOils.test(dish.name))
    expect(unnamed.map((dish) => dish.name)).toEqual([])
  })
})
