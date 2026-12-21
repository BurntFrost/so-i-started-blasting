using UnityEngine;
using UnityEditor;
using System.IO;
using System.Linq;
using System.Globalization;

// Normalized blocking for approach, release and recovery. Auto clamping prevents overshoot.
public static class BakeCamera {
    public static void Export() {
        var push = new AnimationCurve(new Keyframe(0,0), new Keyframe(.34f,.48f), new Keyframe(.5f,1), new Keyframe(.6f,.84f), new Keyframe(1,.18f));
        var arc = new AnimationCurve(new Keyframe(0,0), new Keyframe(.45f,.62f), new Keyframe(.65f,.74f), new Keyframe(1,1));
        var lift = new AnimationCurve(new Keyframe(0,0), new Keyframe(.4f,-.36f), new Keyframe(.55f,-.2f), new Keyframe(.83f,.88f), new Keyframe(1,1));
        var text = "// Baked by tools/BakeCamera.cs in Unity 6000.6.3f1.\n";
        foreach (var (name, curve) in new[] {("push",push), ("arc",arc), ("lift",lift)}) {
            for (int i=0; i<curve.length; i++) {
                AnimationUtility.SetKeyLeftTangentMode(curve, i, AnimationUtility.TangentMode.ClampedAuto);
                AnimationUtility.SetKeyRightTangentMode(curve, i, AnimationUtility.TangentMode.ClampedAuto);
            }
            var samples = Enumerable.Range(0,65).Select(i=>curve.Evaluate(i/64f).ToString("0.#####",CultureInfo.InvariantCulture));
            text += $"export const {name} = [{string.Join(", ", samples)}];\n";
        }
        File.WriteAllText(Path.Combine(Application.dataPath, "../../camera-curves.js"),text);
    }
}
