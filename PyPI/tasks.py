from invoke import Context, task


@task(default=True)
def test(c: Context) -> None:
    """Run all tests"""
    c.run('pytest .')
