use anyhow::{Context, Result};
use std::{fs, path::Path};

fn locked(module: &str, artifact: &str) -> Result<Vec<u32>> {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join(format!("../../apps/android/{module}/gradle.lockfile"));
    let file = fs::read_to_string(path)?;
    let mut versions = file.lines().filter_map(|line| {
        let (coordinate, _) = line.split_once('=')?;
        let (name, version) = coordinate.rsplit_once(':')?;
        (name == artifact).then_some(version)
    });
    let version = versions
        .next()
        .with_context(|| format!("Missing {artifact} in {module}"))?;
    assert!(
        versions.next().is_none(),
        "Conflicting versions of {artifact} in {module}"
    );
    version
        .split('.')
        .map(|part| Ok(part.parse::<u32>()?))
        .collect()
}

#[test]
fn verification_and_release_use_compatible_android_dependency_locks() -> Result<()> {
    for (artifact, minimum) in [
        ("androidx.compose:compose-bom", [2026, 12, 0]),
        ("androidx.activity:activity-compose", [1, 13, 1]),
        ("androidx.lifecycle:lifecycle-runtime-compose", [2, 11, 1]),
        ("androidx.lifecycle:lifecycle-viewmodel-compose", [2, 11, 1]),
        ("androidx.navigation3:navigation3-runtime", [1, 2, 2]),
        ("androidx.navigation3:navigation3-ui", [1, 2, 2]),
        ("org.robolectric:robolectric", [4, 18, 1]),
    ] {
        let version = locked("app", artifact)?;
        assert!(version.as_slice() >= minimum.as_slice());
    }
    let runner = "org.robolectric:robolectric";
    assert_eq!(locked("app", runner)?, locked("data", runner)?);
    Ok(())
}

#[test]
fn ci_installs_the_platform_that_compose_requires() {
    let action = include_str!("../../../.github/actions/android-sdk/action.yml");
    let setup = action
        .lines()
        .find(|line| line.contains("sdkmanager") && line.contains("--install"));
    assert!(setup.is_some_and(|line| line.contains("\"platforms;android-37.1\"")));
}
