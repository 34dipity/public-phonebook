mod support;
use anyhow::Result;
use std::process::{Command, Output};
use support::Repository;

fn invoke(repo: &Repository, arguments: &[&str]) -> Result<Output> {
    Ok(Command::new(env!("CARGO_BIN_EXE_delivery"))
        .arg("--root")
        .arg(&repo.root)
        .args(arguments)
        .output()?)
}

#[test]
fn actual_commands_refuse_invalid_store_numbers_and_source_versions() -> Result<()> {
    let repo = Repository::new()?;
    for (arguments, expected) in [
        (vec!["version", "ios"], "1.0.0\n"),
        (vec!["version", "android"], "1.0.0\n"),
        (vec!["build-number", "42"], "4201\n"),
        (vec!["store-build-number", "2100000000"], "2100000000\n"),
    ] {
        let output = invoke(&repo, &arguments)?;
        assert!(output.status.success());
        assert_eq!(String::from_utf8(output.stdout)?, expected);
    }
    for arguments in [
        ["build-number", "0"],
        ["build-number", "4294967295"],
        ["store-build-number", "0"],
        ["store-build-number", "2100000001"],
    ] {
        assert!(!invoke(&repo, &arguments)?.status.success());
    }
    repo.write("apps/ios/version.txt", "1.0.0\n2.0.0\n")?;
    assert!(!invoke(&repo, &["version", "ios"])?.status.success());
    assert!(
        !invoke(&repo, &["admit", &"a".repeat(64), &"b".repeat(64)])?
            .status
            .success()
    );
    assert!(
        invoke(&repo, &["admit", &"a".repeat(64), &"a".repeat(64)])?
            .status
            .success()
    );
    Ok(())
}

#[cfg(unix)]
#[test]
fn android_keys_track_the_installed_compile_platform() -> Result<()> {
    use std::os::unix::fs::PermissionsExt;

    let repo = Repository::new()?;
    let wrapper = "apps/android/gradlew";
    repo.write(
        wrapper,
        "#!/bin/sh\n[ \"$1\" = --version ] || exit 1\necho Gradle\n",
    )?;
    std::fs::set_permissions(
        repo.root.join(wrapper),
        std::fs::Permissions::from_mode(0o700),
    )?;
    let platform = "target/sdk/platforms/android-37.1/source.properties";
    repo.write(platform, "Pkg.Revision=1\n")?;
    repo.write("target/sdk/build-tools/36.0.0/source.properties", "36.0.0")?;
    let key = || -> Result<Vec<u8>> {
        let output = Command::new(env!("CARGO_BIN_EXE_delivery"))
            .arg("--root")
            .arg(&repo.root)
            .args(["platform-key", "android", "--scope", "check"])
            .env("ANDROID_HOME", repo.root.join("target/sdk"))
            .output()?;
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
        Ok(output.stdout)
    };
    let obsolete = "target/sdk/platforms/android-37.0/source.properties";
    repo.write(obsolete, "Pkg.Revision=2\n")?;
    let initial = key()?;
    repo.write(obsolete, "Pkg.Revision=3\n")?;
    assert_eq!(key()?, initial);
    repo.write(platform, "Pkg.Revision=2\n")?;
    let updated = key()?;
    assert_ne!(updated, initial);
    std::fs::remove_file(repo.root.join(obsolete))?;
    assert_eq!(key()?, updated);
    Ok(())
}

#[test]
fn retired_publication_plans_are_not_cli_operations() -> Result<()> {
    let repo = Repository::new()?;
    for command in [
        "plan",
        "verify",
        "dispatch",
        "status",
        "dataset",
        "controller",
        "gate",
    ] {
        assert!(!invoke(&repo, &[command, "--help"])?.status.success());
    }
    Ok(())
}
