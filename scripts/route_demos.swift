import Foundation
import CoreLocation

@main
struct RouteDemos {
    struct Course: Decodable {
        let id, sport, poly: String
    }

    struct Stretch: Encodable {
        let from, to: Double
        let key: String
    }

    struct Demo: Encodable {
        let km: Double
        let minutes, climb: Int
        let profile: [Double]
        let surface, way, grade: [Stretch]
        let steepest: [Double]?
        let shape: String
    }

    enum Failure: Error { case noPaths(String), noHeights(String) }

    static func main() async throws {
        let root = URL(fileURLWithPath: CommandLine.arguments[1])
        let data = FileHandle.standardInput.readDataToEndOfFile()
        let course = try JSONDecoder().decode(Course.self, from: data)
        let points = FamousPolyline.decode(course.poly)
        guard let route = Away.corridor(points, reach: 1000), let sport = Sport(rawValue: course.sport)
        else { throw Failure.noPaths(course.id) }
        let projected = course.id == "zermatt-five-lakes"
        let paths = projected ? route.squares.map { "14/\($0.x)/\($0.y).pbf" } : route.tiles.map { "\($0.path).d" }
        let heights = route.heights.map { "terrarium-12-\($0.x)-\($0.y).png" }
        if CommandLine.arguments.contains("--tiles") {
            print((paths + heights).joined(separator: "\n"))
            return
        }
        let ground: [GroundTile]
        if projected {
            let tiles = try zip(route.squares, paths).map { ($0, try Data(contentsOf: root.appendingPathComponent($1))) }
            guard route.tiles.count == 1, let read = await Away.groundDraft(from: tiles, layers: [
                "transportation", "waterway", "park", "landcover", "landuse", "water", "water_name"]),
                  let packed = GroundPackEncoder.encodeDetail(read.draft, for: route.tiles[0]) else { throw Failure.noPaths(course.id) }
            ground = [try GroundTile(packed: packed)]
        } else {
            ground = try paths.map { try GroundTile(packed: Data(contentsOf: root.appendingPathComponent($0))) }
        }
        let terrain = Terrain(files: heights.map { root.appendingPathComponent($0) })
        guard points.allSatisfy({ terrain.height($0) != nil }) else { throw Failure.noHeights(course.id) }
        guard let engine = Engine(tiles: ground, terrain: terrain, outings: [], home: route.centre, reach: route.reach),
              engine.reaches(points), let line = engine.course(points, sport: sport, asDrawn: true)
        else { throw Failure.noPaths(course.id) }
        guard line.profile.count > 1 else { throw Failure.noHeights(course.id) }
        let steepest = HillFacts.of(line).steepest.map { [$0.0, $0.1] }
        let demo = Demo(km: line.km, minutes: line.minutes, climb: line.climb, profile: line.profile,
                        surface: line.ground.map { Stretch(from: $0.from, to: $0.to, key: $0.word.surface.rawValue) },
                        way: line.ways.map { Stretch(from: $0.from, to: $0.to, key: $0.word.rawValue) },
                        grade: HillsChart.grades(line).map { Stretch(from: $0.from, to: $0.to, key: String($0.step)) },
                        steepest: steepest, shape: line.shape.rawValue)
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        FileHandle.standardOutput.write(try encoder.encode(demo))
    }
}
