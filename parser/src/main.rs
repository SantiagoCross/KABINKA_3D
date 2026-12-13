use std::path::Path;

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 3 {
        return Err("usage: kabinka-b3d input.b3d output.obj".into());
    }
    let input = Path::new(&args[1]);
    let output = Path::new(&args[2]);
    let job = dowel::job::Job::open(input)?;
    let parts = dowel::job::parts(&job)?;
    dowel::obj::save(output, &parts, job.project.as_ref(), &job.name)?;
    eprintln!("converted {} parts", parts.len());
    Ok(())
}
